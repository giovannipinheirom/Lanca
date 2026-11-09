import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../state/appContext";
import { BrandMark } from "../components/Logo";

// Termos de Uso e Política de Privacidade (plano, seções 9 e 10: publicar antes de vender; LGPD).
// MODELO: revisar com um advogado e trocar os [INSERIR ...] pelos dados da empresa antes de abrir as vendas.
const UPDATED = "8 de novembro de 2026";
const COMPANY = "[INSERIR razão social e CNPJ]";
const DPO = "[INSERIR nome e e-mail do encarregado de dados]";

function H({ children }: { children: ReactNode }) {
  return <h2 className="mt-10 font-display text-2xl font-bold">{children}</h2>;
}
function P({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-base leading-relaxed text-fg/90">{children}</p>;
}
function L({ items }: { items: ReactNode[] }) {
  return <ul className="mt-3 list-disc space-y-1.5 pl-5 text-base leading-relaxed text-fg/90">{items.map((i, k) => <li key={k}>{i}</li>)}</ul>;
}

function Shell({ title, children }: { title: string; children: ReactNode }) {
  const { branding } = useApp();
  useEffect(() => { document.title = `${title} — ${branding.app_name}`; }, [title, branding.app_name]);
  return (
    <div className="relative h-screen overflow-y-auto bg-bg" data-scroll-root>
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link to="/oferta" className="flex items-center gap-2.5"><BrandMark /><span className="font-display text-lg font-bold">{branding.app_name}</span></Link>
          <nav className="flex gap-4 text-sm text-muted">
            <Link to="/termos" className="hover:text-fg">Termos</Link>
            <Link to="/privacidade" className="hover:text-fg">Privacidade</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12">
        <p className="font-mono text-xs text-muted">Atualizado em {UPDATED}</p>
        <h1 className="mt-2 font-display text-4xl font-bold">{title}</h1>
        {children}
      </main>
    </div>
  );
}

export function Terms() {
  const { branding } = useApp();
  const app = branding.app_name;
  return (
    <Shell title="Termos de Uso">
      <P>Estes termos regem o uso do {app}, plataforma oferecida por {COMPANY} ("nós"). Ao criar uma conta, você concorda com eles e com a <Link to="/privacidade" className="underline underline-offset-2">Política de Privacidade</Link>.</P>

      <H>1. O que é o {app}</H>
      <P>Um software por assinatura para quem vende produtos digitais de baixo valor com anúncios: radar de ofertas a partir de dados públicos da Biblioteca de Anúncios do Meta, organização das suas ofertas por fases, ferramentas de criação com inteligência artificial (IA) e cálculo de métricas a partir dos relatórios que você envia.</P>

      <H>2. Conta</H>
      <L items={[
        "Você precisa ter 18 anos ou mais e dar informações verdadeiras.",
        "A conta é pessoal; você responde pelo que é feito com o seu acesso e deve guardar a senha.",
        "Podemos suspender a conta em caso de fraude, uso que viole estes termos ou ordem legal.",
      ]} />

      <H>3. Planos, créditos e pagamento</H>
      <L items={[
        "Os planos, ferramentas avulsas e recargas têm o preço e os créditos mostrados na hora da compra.",
        "Cada uso de IA consome os créditos indicados na tela. Créditos do plano são repostos na renovação até o limite mensal e não acumulam; créditos de recarga não expiram enquanto a conta existir.",
        "Assinaturas mensais renovam automaticamente no cartão até você cancelar. O plano anual pago de uma vez (por exemplo, no Pix) vale por 12 meses e não renova sozinho.",
        "Arrependimento: em até 7 dias da primeira compra, você pode pedir o reembolso integral (Código de Defesa do Consumidor, art. 49).",
        "Você cancela quando quiser, pelo portal de assinatura ou pela plataforma onde comprou; o acesso segue até o fim do período pago.",
      ]} />

      <H>4. Inteligência artificial e resultados</H>
      <L items={[
        "O conteúdo gerado por IA pode ter erros. Revise tudo antes de publicar ou anunciar.",
        "O radar mostra quantos anúncios estavam ativos quando a mineração foi feita. É um sinal de escala, não prova de venda, e a contagem é um mínimo.",
        "Não prometemos faturamento, vendas ou aprovação de anúncios. Métricas e recomendações do consultor dependem dos dados que você envia.",
      ]} />

      <H>5. Uso aceitável</H>
      <P>Você não pode usar o {app} para:</P>
      <L items={[
        "inventar prova: depoimentos, números de vendas, resultados de clientes, avaliações, urgência ou escassez que não existem;",
        "copiar textos, imagens, vídeos ou marcas de terceiros (modelar o mecanismo é diferente de copiar);",
        "enviar fotos de pessoas sem autorização delas, de crianças ou de pessoas famosas;",
        "conteúdo ilegal, enganoso, discriminatório, sexual explícito, ou promessas de cura e de renda garantida;",
        "violar as políticas de anúncios das plataformas onde você anuncia.",
      ]} />

      <H>6. Seu conteúdo</H>
      <P>O que você envia e o que você gera é seu. Você nos autoriza a guardar e processar esse conteúdo só para prestar o serviço. Páginas que você publica num link do {app} são públicas; você responde pelo que publica.</P>

      <H>7. Limitação de responsabilidade</H>
      <P>O serviço é oferecido como está. Na medida permitida em lei, não respondemos por lucros cessantes, perdas de anúncios ou decisões de negócio tomadas a partir das ferramentas. Nossa responsabilidade total fica limitada ao valor pago nos últimos 12 meses.</P>

      <H>8. Mudanças e foro</H>
      <P>Podemos mudar estes termos avisando com antecedência pelo e-mail da conta. Vale a lei brasileira; fica eleito o foro do domicílio do consumidor.</P>
      <P>Contato: {branding.support_url ? <a href={branding.support_url} className="underline underline-offset-2">{branding.support_url}</a> : "[INSERIR e-mail de suporte]"}.</P>
    </Shell>
  );
}

export function Privacy() {
  const { branding } = useApp();
  const app = branding.app_name;
  return (
    <Shell title="Política de Privacidade">
      <P>Esta política explica como {COMPANY}, controladora dos dados, trata dados pessoais no {app}, de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD).</P>

      <H>1. Dados que tratamos</H>
      <L items={[
        "Cadastro: nome, e-mail e senha (guardada cifrada pelo provedor de autenticação).",
        "Uso: ofertas, hipóteses, gerações, relatórios de anúncios que você envia (gasto, cliques, vendas) e registros de créditos.",
        "Pagamento: dados da compra enviados pela plataforma de pagamento (não guardamos número de cartão).",
        "Fotos de rosto, quando você usa o Fotos Pro ou o Influencer IA, só com o seu consentimento específico.",
        "Dados técnicos: preferências salvas no seu navegador (tema, filtros) e registros de acesso para segurança.",
      ]} />

      <H>2. Para que usamos e com qual base legal</H>
      <L items={[
        "Prestar o serviço e cobrar (execução de contrato, art. 7º, V).",
        "Gerar imagens a partir de fotos de rosto (consentimento, art. 7º, I e art. 11, I), que você pode revogar.",
        "Segurança, prevenção a fraude e cumprimento de obrigações legais e fiscais (arts. 7º, II e IX).",
        "Comunicações sobre a conta e o serviço (execução de contrato e legítimo interesse).",
      ]} />

      <H>3. Com quem compartilhamos</H>
      <P>Só com fornecedores necessários para o serviço, que tratam os dados em nosso nome:</P>
      <L items={[
        "Supabase (banco de dados, autenticação e arquivos) e Vercel (hospedagem do site);",
        "Google e OpenAI (modelos de IA), que recebem o texto e as imagens de cada pedido de geração;",
        "Stripe, Hotmart, Kiwify ou Ticto (pagamentos), conforme onde você comprou.",
      ]} />
      <P>Alguns desses fornecedores processam dados fora do Brasil (por exemplo, nos Estados Unidos), com cláusulas contratuais e medidas de segurança adequadas (art. 33 da LGPD). Não vendemos dados pessoais.</P>

      <H>4. Radar de ofertas</H>
      <P>O radar usa informações públicas de anunciantes (nome da página, contagem de anúncios e link da Biblioteca de Anúncios). O {app} não hospeda criativos de terceiros; só aponta o link público.</P>

      <H>5. Por quanto tempo guardamos</H>
      <P>Enquanto a conta existir. Ao excluir a conta, apagamos ou anonimizamos os dados em até 30 dias, exceto o que a lei manda guardar (por exemplo, registros fiscais e de acesso pelos prazos legais). Fotos de rosto são apagadas quando você as remove ou revoga o consentimento.</P>

      <H>6. Seus direitos</H>
      <P>Você pode pedir confirmação, acesso, correção, anonimização, portabilidade, exclusão, informação sobre compartilhamento e revogar o consentimento (art. 18 da LGPD), pelo contato do encarregado abaixo. Também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</P>

      <H>7. Segurança</H>
      <P>Acesso por conta e senha, regras de acesso no banco (cada cliente só vê os próprios dados), arquivos privados com links temporários, chaves de API cifradas e conexões criptografadas.</P>

      <H>8. Encarregado e contato</H>
      <P>Encarregado de dados (DPO): {DPO}.</P>
      <P>Menores de 18 anos não podem usar o {app}. Mudanças nesta política serão avisadas pelo e-mail da conta.</P>
    </Shell>
  );
}
