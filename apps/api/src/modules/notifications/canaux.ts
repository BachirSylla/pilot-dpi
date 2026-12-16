import { Inject, Injectable } from '@nestjs/common';
import type { CanalNotification } from '@pilot-dpi/contrats';
import { createTransport, type Transporter } from 'nodemailer';
import { CONFIGURATION, type Configuration } from '../../config/configuration.js';

/**
 * Canaux de notification (docs/05-architecture.md, points d'extension). Ajouter WhatsApp
 * ou le SMS = une nouvelle classe fournie sous CANAUX_NOTIFICATION, rien d'autre.
 */
export interface PieceJointe {
  nom: string;
  contenu: Buffer;
  type: string;
}

export interface NotificationAEnvoyer {
  destinataire: { prenom: string; nom: string; email: string };
  sujet: string;
  /** Corps HTML, produit par les gabarits */
  contenu: string;
  piecesJointes: PieceJointe[];
}

export interface AdaptateurCanal {
  readonly canal: CanalNotification;
  /** Lève une erreur si l'envoi échoue : la file la consigne et réessaie. */
  envoyer(notification: NotificationAEnvoyer): Promise<void>;
}

export const CANAUX_NOTIFICATION = Symbol('CANAUX_NOTIFICATION');

/** Version texte, pour les messageries qui n'affichent pas le HTML. */
export function versTexte(html: string): string {
  return html
    .replace(/<(style|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 : $1')
    .replace(/<(br|\/p|\/div|\/tr|\/h\d|\/li)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** E-mail par le serveur SMTP de la VM ODS (Mailpit en développement). */
@Injectable()
export class CanalEmail implements AdaptateurCanal {
  readonly canal = 'EMAIL' as const;
  private readonly transport?: Transporter;
  private readonly expediteur: string;

  constructor(@Inject(CONFIGURATION) config: Configuration) {
    this.expediteur = config.EMAIL_EXPEDITEUR ?? 'PILOT DPI <pilot-dpi@localhost>';
    if (config.SMTP_HOTE) {
      const port = config.SMTP_PORT ?? 25;
      this.transport = createTransport({
        host: config.SMTP_HOTE,
        port,
        secure: port === 465,
        auth: config.SMTP_UTILISATEUR
          ? { user: config.SMTP_UTILISATEUR, pass: config.SMTP_MOT_DE_PASSE ?? '' }
          : undefined,
      });
    }
  }

  async envoyer(n: NotificationAEnvoyer): Promise<void> {
    if (!this.transport) throw new Error('Envoi d’e-mails non configuré (SMTP_HOTE absent).');
    await this.transport.sendMail({
      from: this.expediteur,
      to: { name: `${n.destinataire.prenom} ${n.destinataire.nom}`, address: n.destinataire.email },
      subject: n.sujet,
      html: n.contenu,
      text: versTexte(n.contenu),
      attachments: n.piecesJointes.map((p) => ({
        filename: p.nom,
        content: p.contenu,
        contentType: p.type,
      })),
    });
  }
}
