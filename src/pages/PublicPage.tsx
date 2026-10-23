import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { backend } from "../lib/backend";
import { PAGE_SANDBOX } from "../tools/paginas/frame";
import { Spinner } from "../components/ui";

// Página publicada pelo cliente (/p/<endereço>). Abre sem login.
// O HTML roda num iframe isolado (sandbox sem allow-same-origin): não acessa a sessão do app.
export default function PublicPage() {
  const { slug = "" } = useParams();
  const [page, setPage] = useState<{ name: string; html: string } | null | undefined>(undefined);

  useEffect(() => {
    backend.getPublishedPage(slug).then(setPage).catch(() => setPage(null));
  }, [slug]);

  useEffect(() => {
    if (page) document.title = page.name;
  }, [page]);

  if (page === undefined) return <div className="flex h-screen items-center justify-center bg-white"><Spinner /></div>;
  if (!page) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-2 bg-white p-6 text-center text-gray-700">
        <p className="text-lg font-semibold">Página não encontrada</p>
        <p className="text-sm text-gray-500">O endereço pode estar errado ou a página saiu do ar.</p>
      </div>
    );
  }
  return <iframe title={page.name} srcDoc={page.html} sandbox={PAGE_SANDBOX} className="fixed inset-0 h-full w-full border-0 bg-white" />;
}
