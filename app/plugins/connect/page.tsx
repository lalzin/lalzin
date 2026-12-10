import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isConnectEnabled } from '@/lib/pluginConfig';
import { defaultContent } from '@/lib/content';
import { suite, suiteImage } from '@/lib/plugins';
import { connectAvailability, getConnectSettings } from '@/lib/connect';
import ConnectPage from './ConnectPage';

const { site, artist } = defaultContent;
const description = `${suite.name} Connect : l’app gratuite de ${artist.name} qui installe, met à jour et désinstalle les plugins ${suite.name}, avec les nouveautés de chaque version. macOS et Windows.`;

export const metadata: Metadata = {
  title: `${suite.name} Connect · installer et mettre à jour les plugins`,
  description,
  alternates: { canonical: '/plugins/connect' },
  openGraph: {
    type: 'website',
    title: `${suite.name} Connect · ${artist.name}`,
    description,
    url: `${site.url}/plugins/connect`,
    images: [{ url: suiteImage(suite.images.og), width: 1200, height: 630, alt: suite.name }],
  },
};

/**
 * Page de l'app Connect : les plugins y renvoient
 * (https://www.lalzin.com/plugins/connect) quand Connect n'est pas installé.
 * Elle n'existe que si Connect est activé dans /admin → Plugins. Sans
 * installateur réglé, elle annonce « bientôt disponible ».
 */
export default async function Page() {
  if (!(await isConnectEnabled())) notFound();
  const settings = await getConnectSettings();
  return <ConnectPage version={settings.version} available={connectAvailability(settings)} />;
}
