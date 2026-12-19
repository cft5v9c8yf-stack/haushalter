import icon from '../../scripts/icon.svg?raw';

/** The app's sign, the same picture as the icon on the Home Screen (scripts/icon.svg). */
export function AppLogo({ size = 64 }: { size?: number }) {
  const svg = icon.replace('<svg ', `<svg width="${size}" height="${size}" role="img" aria-label="Haushalter" `);
  return <span className="app-logo" style={{ display: 'inline-flex' }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
