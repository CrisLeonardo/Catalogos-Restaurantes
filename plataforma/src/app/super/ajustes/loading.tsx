import PageSkeleton from '@/components/admin/page-skeleton';

/** Al cambiar de parte, el índice se queda y esto dice que la otra ya viene. */
export default function AjustesLoading() {
  return <PageSkeleton label="los ajustes" cards={2} />;
}
