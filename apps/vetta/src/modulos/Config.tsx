import { useState } from "react";
import { useSistema } from "../lib/store";
import { Campo, Modal, Painel, Selo, Tabela } from "../ui";
import { nomeLoja } from "../lib/consultas";
import { pct, uid } from "../lib/util";

export default function Config() {
  const { e, agir, restaurar } = useSistema();
  const [confirmar, setConfirmar] = useState(false);
  const [novo, setNovo] = useState({ nome: "", lojaId: e.lojas[0].id });
  const tamanho = new Blob([JSON.stringify(e)]).size;
  return (
    <div className="duas-colunas">
      <Painel titulo="Empresa">
        <div className="form-grade uma">
          <Campo rotulo="Razão social"><input className="input" value={e.empresa.nome} onChange={(ev) => agir((r) => { r.empresa.nome = ev.target.value; })} /></Campo>
          <Campo rotulo="CNPJ"><input className="input" value={e.empresa.cnpj} onChange={(ev) => agir((r) => { r.empresa.cnpj = ev.target.value; })} /></Campo>
          <Campo rotulo="Série das notas"><input className="input" type="number" value={e.fiscal.serie} onChange={(ev) => agir((r) => { r.fiscal.serie = Number(ev.target.value); })} /></Campo>
        </div>
        <h4 className="subtitulo">Lojas</h4>
        <ul className="lista-simples">
          {e.lojas.map((l) => <li key={l.id}><span><i className="ponto-cor" style={{ background: l.cor }} />{l.nome}</span><small>{l.cidade}</small></li>)}
        </ul>
      </Painel>
      <Painel titulo="Vendedores">
        <Tabela linhas={e.vendedores.filter((v) => v.id !== "v9")} chave={(v) => v.id} compacta porPagina={12}
          colunas={[
            { id: "n", titulo: "Nome", render: (v) => v.nome },
            { id: "l", titulo: "Loja", render: (v) => nomeLoja(e, v.lojaId) },
            { id: "c", titulo: "Comissão", render: (v) => pct(v.comissao, 0) },
            { id: "a", titulo: "", render: (v) => (
              <button className="btn btn-mini btn-fantasma" onClick={() => agir((r) => { const x = r.vendedores.find((y) => y.id === v.id)!; x.ativo = !x.ativo; })}>
                {v.ativo ? <Selo tom="verde">ativo</Selo> : <Selo>inativo</Selo>}
              </button>
            ) },
          ]} />
        <div className="pag-linha">
          <Campo rotulo="Novo vendedor"><input className="input" value={novo.nome} onChange={(ev) => setNovo({ ...novo, nome: ev.target.value })} /></Campo>
          <Campo rotulo="Loja"><select className="input" value={novo.lojaId} onChange={(ev) => setNovo({ ...novo, lojaId: ev.target.value })}>{e.lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></Campo>
          <button className="btn btn-primario" disabled={!novo.nome.trim()} onClick={() => { agir((r) => { r.vendedores.push({ id: uid("v"), nome: novo.nome.trim(), lojaId: novo.lojaId, comissao: 0.03, ativo: true }); }, "Vendedor incluído."); setNovo({ ...novo, nome: "" }); }}>Incluir</button>
        </div>
      </Painel>
      <Painel titulo="Dados da demonstração" className="col-inteira">
        <p>Tudo o que você faz aqui fica salvo só neste navegador ({Math.round(tamanho / 1024)} KB). Nenhum dado sai do seu computador. A empresa, os clientes e os números são fictícios.</p>
        <button className="btn btn-perigo" onClick={() => setConfirmar(true)}>Restaurar dados de demonstração</button>
      </Painel>
      {confirmar && (
        <Modal titulo="Restaurar dados?" onFechar={() => setConfirmar(false)} largura={420}
          rodape={<><button className="btn" onClick={() => setConfirmar(false)}>Cancelar</button><button className="btn btn-perigo" onClick={() => { restaurar(); setConfirmar(false); }}>Restaurar</button></>}>
          <p>Vendas, cadastros e lançamentos feitos por você serão apagados e os dados de exemplo voltam ao início.</p>
        </Modal>
      )}
    </div>
  );
}
