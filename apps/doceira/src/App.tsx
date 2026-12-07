import { useCallback, useState } from "react";
import type { Produto } from "./data/catalogo";
import { Cardapio } from "./components/Cardapio";
import { Carrinho } from "./components/Carrinho";
import { Hero3D } from "./components/Hero3D";
import { ProdutoModal } from "./components/ProdutoModal";
import { BotaoFlutuante, Cabecalho, Como, Faixa, Festa, Rodape, Sabores } from "./components/Secoes";

export function App() {
  const [produto, setProduto] = useState<Produto | null>(null);
  const fechar = useCallback(() => setProduto(null), []);
  return (
    <>
      <Cabecalho />
      <main>
        <Hero3D />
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
