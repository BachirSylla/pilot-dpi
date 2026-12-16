import { render, screen } from '@testing-library/react';
import { ModeProjection } from '../ModeProjection.tsx';
import {
  BarreAvancement,
  ChangementMeteo,
  Delta,
  PictoMeteo,
  PlaqueCode,
} from '../signature/index.ts';

describe('composants signature', () => {
  it('PictoMeteo : une forme par météo, nommée quand elle est seule', () => {
    const { container } = render(
      <>
        <PictoMeteo meteo="VERT" />
        <PictoMeteo meteo="ORANGE" />
        <PictoMeteo meteo="ROUGE" decoratif />
      </>,
    );
    expect(screen.getByRole('img', { name: 'Météo vert' })).toBeInTheDocument();
    expect(container.querySelectorAll('circle')).toHaveLength(1);
    expect(container.querySelectorAll('polygon')).toHaveLength(2);
    // Décoratif : caché aux lecteurs d'écran
    expect(screen.queryByRole('img', { name: 'Météo rouge' })).not.toBeInTheDocument();
  });

  it('Delta : vrai signe moins, et jours pour une date', () => {
    render(
      <>
        <Delta valeur={18} />
        <Delta valeur={-4} />
        <Delta valeur={31} unite="jours" />
      </>,
    );
    expect(screen.getByText('+18')).toHaveClass('text-delta-hausse');
    expect(screen.getByText('−4')).toHaveClass('text-delta-baisse');
    expect(screen.getByText((_, el) => el?.textContent === '+31\u202fj')).toHaveClass(
      'bg-meteo-orange-fond',
    );
  });

  it('BarreAvancement : montre l’ancienne valeur, l’écart et le dit aux lecteurs d’écran', () => {
    render(<BarreAvancement libelle="Avancement" valeur={98} ancienne={80} />);
    const barre = screen.getByRole('progressbar', { name: 'Avancement' });
    expect(barre).toHaveAttribute('aria-valuenow', '98');
    expect(barre).toHaveAttribute('aria-valuetext', '98 %, +18 depuis la dernière réunion');
    expect(screen.getByText('+18')).toBeInTheDocument();
  });

  it('BarreAvancement : un recul est hachuré', () => {
    const { container } = render(<BarreAvancement valeur={95} ancienne={99} />);
    expect(container.querySelector('.hachures-recul')).not.toBeNull();
    expect(screen.getByText('−4')).toBeInTheDocument();
  });

  it('ChangementMeteo : ancien barré, nouveau en clair, phrase pour lecteur d’écran', () => {
    render(<ChangementMeteo avant="VERT" apres="ROUGE" />);
    expect(screen.getByText('Météo : Vert devenue Rouge')).toBeInTheDocument();
    expect(screen.getByText('Vert').tagName).toBe('S');
  });

  it('PlaqueCode affiche le code', () => {
    render(<PlaqueCode code="P001" />);
    expect(screen.getByText('P001')).toHaveClass('chiffres');
  });

  it('ModeProjection force le thème sombre', () => {
    render(
      <ModeProjection>
        <p>Réunion n° 24</p>
      </ModeProjection>,
    );
    expect(screen.getByText('Réunion n° 24').parentElement).toHaveAttribute('data-theme', 'dark');
  });
});
