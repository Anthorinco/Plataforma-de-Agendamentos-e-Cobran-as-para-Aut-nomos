import dotenv from "dotenv";
dotenv.config({ path: ".env.production" });
if (!process.env.CLERK_SECRET_KEY) {
  dotenv.config({ path: ".env" });
}

const USERS = [
  {
    perfil: "Barbearia Vintage Club",
    slug: "barbearia-vintage-teste",
    categoria: "Barbearia (BARBEARIA)",
    clerkId: "user_3JxvJamjb23x6DUGa9mZZa5jPe9",
    email: "teste.barbearia@hubb7.com",
    username: "barbearia_teste",
  },
  {
    perfil: "Studio Glamour & Estética",
    slug: "studio-glamour-teste",
    categoria: "Salão de Beleza (SALAO_BELEZA)",
    clerkId: "user_3JxvKj5hhcW4crhdWJYej9Ohm5x",
    email: "teste.salao@hubb7.com",
    username: "salao_teste",
  },
];

async function main() {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) {
    console.error("ERRO: CLERK_SECRET_KEY não encontrada no ambiente (.env.production ou .env)");
    process.exit(1);
  }

  console.log("===============================================================================");
  console.log("🔗 AGENDAJÁ — LINKS DE ACESSO DIRETO SEM SENHA (CLERK SIGN-IN TICKETS)");
  console.log("===============================================================================\n");

  for (const user of USERS) {
    const res = await fetch("https://api.clerk.com/v1/sign_in_tokens", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        user_id: user.clerkId,
        expires_in_seconds: 2592000, // 30 dias
      }),
    });

    const data = await res.json();
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://agendaja.hubb7.com").replace(/\/$/, "");
    const loginUrl = `${appUrl}/entrar?__clerk_ticket=${data.token}`;
    console.log(`📌 ${user.perfil.toUpperCase()}`);
    console.log(`- Perfil público: ${appUrl}/p/${user.slug}`);
    console.log(`- Categoria: ${user.categoria}`);
    console.log(`- E-mail cadastrado: ${user.email}`);
    console.log(`- Link de Acesso Direto ao Painel (sem senha):`);
    console.log(`  👉 ${loginUrl}\n`);
  }
}

main().catch(console.error);
