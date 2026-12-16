import { render, screen } from '@testing-library/react';
import { App } from '../App.tsx';

describe('App', () => {
  it("affiche le nom de l'application", () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'PILOT DPI' })).toBeInTheDocument();
  });
});
