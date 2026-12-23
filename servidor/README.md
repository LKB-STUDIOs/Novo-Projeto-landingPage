# Atendente de WhatsApp

Responde o cliente na hora e deixa o horário marcado: oferece serviço, dia e horário livre,
pede o nome, confirma, e também remarca, cancela ou passa o contato de uma pessoa.
Não usa IA: segue um roteiro, então não inventa horário e não tem custo por resposta.

**Ver funcionando sem WhatsApp:** `npm run dev` e abra `/projetos/atendente`.

| Arquivo | Para quê |
|---|---|
| `src/lib/atendente/config.ts` | serviços, horários, folgas, antecedência: **é o que você ajusta** |
| `src/lib/atendente/conversa.ts` | o roteiro da conversa |
| `src/lib/atendente/agenda.ts` | regras de horário livre |
| `servidor/atendente.ts` | recebe e envia pelo WhatsApp e guarda a agenda |

## Ligar no WhatsApp de verdade

1. Em developers.facebook.com, crie um app do tipo empresa e adicione o produto **WhatsApp**.
2. Use um **número separado** para o robô. Um número ligado à Cloud API normalmente deixa de funcionar no aplicativo comum.
3. Copie `servidor/.env.example` para `servidor/.env` e preencha.
4. Rode `npm run atendente` (Node 22.18 ou mais novo).
5. Publique num servidor com HTTPS e **disco persistente** (o site estático não serve para isto).
6. No app da Meta, cadastre o webhook `https://SEU-SERVIDOR/webhook`, com o mesmo `WHATSAPP_VERIFY_TOKEN`, e assine o campo `messages`.

## Ver a agenda

No Google Agenda, "Adicionar agenda → De um URL":
`https://SEU-SERVIDOR/agenda.ics?token=SEU_AGENDA_TOKEN`

O Google atualiza agendas assinadas com atraso de várias horas. Para aviso imediato à equipe, falta criar essa notificação.

## Limites

- A agenda é um arquivo num único servidor. Para várias instâncias, use um banco de dados.
- Só responde a quem escreve primeiro. Lembretes enviados depois de 24 h exigem modelos aprovados pela Meta.
- Guarda telefone, nome, serviço e horário; horários com mais de 90 dias são apagados. Avise isso ao cliente na política de privacidade.

## Métricas: CTR por origem

`servidor/metricas.ts` conta, por origem (`utm_source` ou site de referência), as visitas e as que abriram o WhatsApp.
O `painel-ctr` importa o relatório; nele, "impressões" são as visitas.

1. Em `servidor/.env`, preencha `METRICAS_TOKEN` e `METRICAS_ORIGENS`.
2. Rode `npm run metricas` num servidor com HTTPS e **disco persistente**.
3. No build do site, defina `VITE_METRICAS_URL=https://SEU-SERVIDOR/evento`.
4. Baixe `https://SEU-SERVIDOR/relatorio.csv?token=SEU_TOKEN&dias=30` e importe no painel.

O endereço de coleta é público: os números podem ser inflados por quem forjar requisições.
