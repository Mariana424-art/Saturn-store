# Saturn Store — backend

Servidor Node (sem dependências npm) + SQLite. Requer **Node 22.13+**.

```
src/
  server.js        entrada: roteamento por Host (domínio próprio), estáticos em allowlist, CSRF, jobs
  config.js        variáveis de ambiente
  db.js            schema SQLite (valores em centavos)
  auth.js          senha (scrypt) + sessão em cookie HttpOnly
  billing.js       taxa de 3,5%, bloqueio após 24h, desbloqueio ao pagar
  payments.js      Pix: provider "mock" (dev) + ponto de integração do gateway
  domains.js       domínio próprio (prova de posse por TXT)
  routes/          public.js · auth.js · seller.js · admin.js (+ webhook)
public/            index.html + assets/ (o ÚNICO conteúdo servido ao navegador)
test/flow.test.js  fluxo completo: venda → taxa → bloqueio → pagamento → desbloqueio → domínio
```

## Rodar local
```bash
npm test                                   # 11 testes de ponta a ponta
ADMIN_EMAIL=voce@email.com ADMIN_PASSWORD='uma-senha-forte' npm start
# abre http://localhost:3000  (em dev o checkout tem o botão "Simular pagamento")
```

## O que mudou em relação ao HTML único
| Antes (navegador) | Agora (servidor) |
|---|---|
| dados em localStorage | SQLite; o navegador só pede o que tem permissão de ver |
| preço, cupom e total calculados no front | recalculados no servidor a partir do banco |
| botão "Já paguei (simular)" aprovava o pedido | pedido só é aprovado por **webhook assinado** do gateway |
| "admin" = quem abriu o arquivo | papel `admin` no banco, sessão HttpOnly |
| cupom validado comparando string no navegador | validado no servidor, com rate limit |

## Taxa de 3,5% e bloqueio
- Venda aprovada → cria uma linha em `fees` (3,5% do valor, arredondado em centavos) com prazo de `BILLING_GRACE_HOURS` (24h).
- Taxa vencida e não paga → conta `blocked`: painel responde 402, a loja e o domínio próprio ficam indisponíveis e o checkout é recusado.
- Seller bloqueado vê só a tela de pagamento: gera um Pix da soma das taxas; o webhook confirma e a conta é desbloqueada sozinha.
- Roda a cada request autenticado e a cada 60s (job). Admin pode bloquear manualmente ou dar novo prazo (tudo em `audit`).
- O prazo é por taxa: depois que o seller paga, a próxima venda abre um novo ciclo de 24h.

## Colocar em produção
1. **Gateway Pix**: implemente o objeto `gateway` em `src/payments.js` (`createPix` e `parseWebhook`).
   No webhook, depois de validar a assinatura, consulte o status na API do gateway. Se o gateway
   tiver *split de pagamento*, configure 3,5% para a Saturn: a taxa deixa de depender de cobrança.
   Aponte o webhook do gateway para `https://SEU-DOMINIO/webhooks/payments`.
2. `cp .env.example .env`, preencha (`NODE_ENV=production`, `PLATFORM_HOSTS`, segredos longos) e rode com `node --env-file=.env src/server.js` (systemd/pm2).
3. **Caddy** (`Caddyfile`): HTTPS automático para a plataforma e para cada domínio próprio verificado.
4. **DNS da Saturn**: crie `lojas.SEU-DOMINIO` (CNAME/A para o servidor) — é o alvo que o seller aponta.
5. Backup do arquivo `data/saturn.db` (ele é o seu banco).

## Domínio próprio (fluxo do seller)
Painel → Minhas Lojas → loja → **Domínio próprio**: informa o domínio, cria um **TXT** de prova
(`_saturn-challenge.<dominio>`) e um **CNAME** para `lojas.SEU-DOMINIO` (ou **A** para domínio raiz, se
`PLATFORM_IP` estiver definido), clica em *Verificar*. Verificado, o servidor responde por aquele Host
mostrando só a vitrine (login, painel e admin não existem em domínio de seller).

## Sobre "não dá pra clonar / baixar"
O que o navegador recebe (HTML/CSS/JS da vitrine) **sempre** pode ser salvo por qualquer pessoa — isso
não existe como bloquear. O que este backend garante é que copiar o front não leva nada de valor:
banco, regras (preço, taxa, bloqueio), contas e pagamentos só existem no servidor; só `/assets` é servido
(código do servidor, banco e `.env` dão 404); CSP com `frame-ancestors 'none'` impede espelhar a loja em iframe.
O front clonado fica sem API, sem sessão e sem pagamentos.

## Limites atuais (próximos passos naturais)
- SQLite atende bem uma instância; para escalar, migre para Postgres (as queries são SQL simples).
- Imagens ainda ficam no banco (data URL, com validação de tipo e tamanho); o ideal é um storage de objetos.
- Falta e-mail/WhatsApp de aviso antes do bloqueio e recuperação de senha.
- O front foi adaptado automaticamente e validado só por sintaxe; faça um teste manual das telas.

## Temas da loja
`dark` (padrão), `light` e `premium` (preto + dourado: faixa inclinada com as mensagens de promoção rodando, carrossel de produtos, "Destaques" e carrinho lateral). O seller escolhe em Minhas Lojas → loja → Tema da loja. O backend só aceita esses três valores (`src/routes/seller.js`); a vitrine premium está em `shopPremium()` no `public/assets/app.js` e o CSS no final de `style.css` (prefixo `.pm-`).

## Aprovação de contas (painel admin)
- Conta nova nasce **pendente** (`REQUIRE_APPROVAL=1`, padrão). Pendente/recusada não cria loja, não cadastra produto, não conecta domínio, e a vitrine fica indisponível.
- Admin (`#admin`) → **Aprovações**: Aprovar / Recusar (com motivo que o seller vê) / Ver ficha. Contas que já existiam antes desta versão ficam aprovadas automaticamente (migração no `db.js`).
- **Ficha do seller**: dados, taxa em aberto, lojas com botão **Ver loja** (o admin vê a loja mesmo antes de aprovada), produtos e domínios.
- **Domínios**: lista global; o admin pode *Verificar DNS*, *Liberar manualmente* (sem TXT, auditado), adicionar ou remover domínio de qualquer loja.
- Domínio próprio do seller: Minhas Lojas → loja → Domínio próprio (TXT + CNAME). Só responde para contas aprovadas.
- `REQUIRE_APPROVAL=0` aprova todo cadastro automaticamente.

## Formato das imagens (mostrado no painel e validado antes do envio)
| Imagem | Formato | Ideal | Mínimo |
|---|---|---|---|
| Logo | PNG (fundo transparente), JPG, WEBP | 512 × 512 px (quadrado; horizontal até 4:1) | 200 × 80 |
| Banner | JPG/WEBP (PNG se tiver texto) | 1600 × 600 px (8:3, horizontal) | 1000 × 375 |
| Produto | JPG, PNG, WEBP, fundo liso | 1200 × 1600 px (3:4, vertical) | 600 × 800 |
Peso máximo do arquivo: 5 MB. O navegador comprime antes de enviar (logo 260 px, banner 1200 px, produto 720 px); GIF/SVG são recusados.

## Faturamento ao vivo + simulação
- **Tela `#faturamento`** (tela cheia, planeta/anéis/asteroides animados, número que cresce até o valor e sobe sozinho a cada nova venda, atualização a cada 3 s). Seller: menu **Faturamento ao vivo** (só vendas reais das lojas dele; filtro por loja e por período Hoje / 7 dias / 30 dias / Tudo). Admin: `#faturamento-real` (plataforma inteira) ou `#faturamento-demo`.
- **Admin → Simulação**: gera vendas simuladas, envia "webhook fake" (`payment.approved`) avulso ou em loop contínuo e apaga tudo. Pedidos simulados têm `orders.demo=1`: **sem taxa de 3,5%**, invisíveis para o seller e fora de todos os números reais. A tela de demonstração mostra a marca "dados simulados".
- API: `GET /api/seller/stats?period=&store=`, `GET /api/admin/stats?period=&store=&demo=`, `POST /api/admin/demo/sales|webhook`, `GET|DELETE /api/admin/demo`.

## Tipos de conta e equipe
- **Aprovações** → "Aprovar como seller" ou "Aprovar como divulgador". Divulgador = conta de demonstração (`sellers.sim=1`): vê vendas simuladas no faturamento, sem taxa e sem saque, recebe o push "Venda aprovada" a cada webhook fake e ganha uma loja de demonstração. O painel dele exibe o selo "Conta de divulgador · demonstração". Dá para trocar o tipo na ficha do seller.
- **Gerentes** (admin → Gerentes): contas `role=manager` que só enxergam **Suporte** (entram pelo login normal e caem em `#gerente`). Seller/divulgador abre conversas em Suporte; gerente e admin respondem e marcam como resolvido.
