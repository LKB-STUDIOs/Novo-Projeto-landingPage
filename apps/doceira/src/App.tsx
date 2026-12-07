import { useCallback, useLayoutEffect, useState } from "react";
import type { Produto } from "./data/catalogo";
import { Cardapio } from "./components/Cardapio";
import { Carrinho } from "./components/Carrinho";
import { Abertura } from "./components/Abertura";
import { ProdutoModal } from "./components/ProdutoModal";
import { revelarAoRolar } from "./lib/movimento";
import { BotaoFlutuante, Cabecalho, Como, Faixa, Festa, Rodape, Sabores } from "./components/Secoes";

export function App() {
  const [produto, setProduto] = useState<Produto | null>(null);
  const fechar = useCallback(() => setProduto(null), []);
  useLayoutEffect(() => revelarAoRolar(document.body), []);
  return (
    <>
      <Cabecalho />
      <main>
        <Abertura />
        <Faixa />
        <Cardapio onEscolher={setProduto} />
        <Festa />
        <Sabores />
        <Como />
      </main>
      <Rodape />
      <BotaoFlutuante />
      <Carrinho />
      {produto && <ProdutoModal produto={produto} onFechar={fechar} />}
    </>
  );
}
