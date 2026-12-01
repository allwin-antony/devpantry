import type { Metadata } from 'next';
import type { ModuleManifest } from '@/lib/moduleRegistry';
import { getAllTools, getToolBySlug } from '@/lib/loaders/toolLoader';
import ToolsListView from './ListView';
import ToolsDetailView from './DetailView';


const toolsManifest: ModuleManifest = {
  type: 'tools',
  label: 'Developer Tools',
  route: '/tools',
  navSection: 'catalog',
  metadata: {
    title: 'Developer Tools & Utilities',
    description: 'A suite of free online developer utilities: JWT decoders, image compressors, mock data generators, and more.',
  },
  generateMetadata: (item): Metadata => {
    const title = item.seoTitle || item.name;
    const url = `https://devpantry.com/tools/${item.slug}`;
    const images = item.socialImage ? [item.socialImage] : undefined;

    return {
      title,
      description: item.description,
      openGraph: {
        title: `${item.name} | DevPantry`,
        description: item.description,
        url,
        ...(images && { type: 'website', images }),
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description: item.description,
        ...(images && { images }),
      },
      alternates: { canonical: url },
    };
  },
  loader: {
    listAll: getAllTools,

    getBySlug: getToolBySlug,
  },
  renderers: {
    list: ToolsListView,
    detail: ToolsDetailView,
  },
};

export default toolsManifest;
