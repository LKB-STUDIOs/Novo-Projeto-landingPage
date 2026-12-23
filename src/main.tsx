import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, isRouteErrorResponse, Outlet, RouterProvider, ScrollRestoration, useRouteError } from "react-router";
import { Esqueleto } from "./components/Esqueleto";
import "./styles/global.css";
import { aplicarTema, temaSalvo } from "./lib/tema";
import { aplicarIdioma, useIdioma } from "./lib/idioma";
import { iniciarMetricas } from "./lib/metricas";

aplicarTema(temaSalvo());
aplicarIdioma();
iniciarMetricas();

/*
 * Depois de uma atualização do site, quem estava com a página aberta pode pedir um arquivo
 * que mudou de nome. Nesse caso recarregamos uma vez (nunca em loop) para pegar a versão nova.
 */
const CHAVE_RECARGA = "apice-recarregou";
window.addEventListener("vite:preloadError", (e) => {
  let ja = false;
  try { ja = sessionStorage.getItem(CHAVE_RECARGA) === "1"; sessionStorage.setItem(CHAVE_RECARGA, "1"); } catch { /* sem storage */ }
  if (!ja) {
    e.preventDefault();
    window.location.reload();
  }
});
window.addEventListener("load", () => {
  setTimeout(() => { try { sessionStorage.removeItem(CHAVE_RECARGA); } catch { /* ok */ } }, 10000);
});

const ERRO = {
  pt: { nao: "Página não encontrada.", falha: "Algo não carregou direito.", confira: "Confira o endereço ou volte ao início.", conexao: "Pode ter sido a conexão. Tente recarregar a página.", recarregar: "Recarregar", voltar: "Voltar ao início" },
  en: { nao: "Page not found.", falha: "Something didn't load properly.", confira: "Check the address or go back to the home page.", conexao: "It may have been the connection. Try reloading the page.", recarregar: "Reload", voltar: "Back to home" },
  es: { nao: "Página no encontrada.", falha: "Algo no se cargó bien.", confira: "Revisa la dirección o vuelve al inicio.", conexao: "Puede haber sido la conexión. Intenta recargar la página.", recarregar: "Recargar", voltar: "Volver al inicio" },
};

function Erro() {
  const erro = useRouteError();
  const t = ERRO[useIdioma()];
  const pagina = isRouteErrorResponse(erro) && erro.status === 404;
  return (
    <main className="erro-app">
      <p className="erro-marca">apice</p>
      <h1>{pagina ? t.nao : t.falha}</h1>
      <p>{pagina ? t.confira : t.conexao}</p>
      <div className="erro-acoes">
        {!pagina && <button onClick={() => window.location.reload()}>{t.recarregar}</button>}
        <a href={import.meta.env.BASE_URL}>{t.voltar}</a>
      </div>
    </main>
  );
}

// cada página vira um arquivo separado: o visitante só baixa o que abre
const Home = lazy(() => import("./pages/Home"));
const Ferrus = lazy(() => import("./pages/ferrus/Ferrus"));
const Brisa = lazy(() => import("./pages/brisa/Brisa"));
const TodosProjetos = lazy(() => import("./pages/TodosProjetos"));
const NaoEncontrada = lazy(() => import("./pages/NaoEncontrada"));
const Admin = lazy(() => import("./pages/admin/Admin"));
const Atendente = lazy(() => import("./pages/atendente/Atendente"));
const Agendar = lazy(() => import("./pages/agendar/Agendar"));

function Layout() {
  return (
    <>
      <ScrollRestoration />
      <Suspense fallback={<Esqueleto />}>
        <Outlet />
      </Suspense>
    </>
  );
}

const router = createBrowserRouter(
  [
    {
      path: "/",
      element: <Layout />,
      errorElement: <Erro />,
      children: [
        { index: true, element: <Home /> },
        { path: "projetos", element: <TodosProjetos /> },
        { path: "projetos/ferrus/:modulo?/:aba?", element: <Ferrus /> },
        { path: "projetos/brisa", element: <Brisa /> },
        { path: "admin/:aba?", element: <Admin /> },
        { path: "projetos/atendente", element: <Atendente /> },
        { path: "agendar", element: <Agendar /> },
        { path: "*", element: <NaoEncontrada /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" },
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
