import { ArticleEditor } from '@/components/admin/ArticleEditor';
import { requireAuth } from '@/lib/admin/guard';
import { mediaBaseUrl } from '@/lib/storage';

export const metadata = { title: 'Tulis baru' };

export default async function NewArticle() {
  await requireAuth(['admin', 'redaktur', 'wartawan']);
  return <ArticleEditor initial={null} mediaBase={mediaBaseUrl()} />;
}
