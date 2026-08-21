"use client";

import { ErroRotaPublica } from "@/componentes/erro-rota-publica";

export default function ErroPerfilPublico({
  error,
  retry,
}: Readonly<{ error: Error & { digest?: string }; retry: () => void }>) {
  return <ErroRotaPublica error={error} retry={retry} />;
}
