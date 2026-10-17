import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { executarNoBanco } from "@/compartilhado/contexto-banco";
import { garantirIndicesIniciais } from "@/compartilhado/indices-bancos";
import { obterPrisma, obterPrismaDoBanco } from "@/compartilhado/prisma";

// Somente execução explícita com conexões privadas. Todas as gravações são revertidas.
describe.skipIf(process.env.AGENDAJA_VALIDAR_SHARDS!=="true")("smoke dos bancos reais",()=>{
  afterAll(async()=>{await Promise.all(["principal","secundario"].map(id=>obterPrismaDoBanco(id).$disconnect()));});
  it.each(["principal","secundario"])("roteia e preserva a proteção de sobreposição em %s",async bancoId=>{
    await garantirIndicesIniciais();
    const prisma=obterPrismaDoBanco(bancoId);
    const id=`smoke-${randomUUID()}`;
    const reverter=new Error("REVERTER_SMOKE");
    await expect(executarNoBanco(bancoId,async()=>{
      expect(await obterPrisma()).toBe(prisma);
      return prisma.$transaction(async tx=>{
        await tx.perfilProfissional.create({data:{id,clerkUsuarioId:id,slug:id,nomePublico:"Validacao revertida",categoria:"BARBEARIA",telefoneWhatsapp:"5579000000000",cidade:"Lagarto",estado:"SE"}});
        const dados={perfilProfissionalId:id,clienteNome:"Validacao revertida",clienteEmail:"smoke@example.invalid",clienteTelefoneWhatsapp:"5579000000000",estado:"AGUARDANDO_CONFIRMACAO" as const,inicio:new Date("2098-01-01T12:00:00Z"),fim:new Date("2098-01-01T12:30:00Z"),precoTotalCentavos:1000,valorAntecipadoCentavos:0};
        const reserva=await tx.reserva.create({data:dados});
        expect((await tx.reserva.findUnique({where:{id:reserva.id}}))?.perfilProfissionalId).toBe(id);
        await tx.$executeRawUnsafe("SAVEPOINT validar_sobreposicao");
        await expect(tx.reserva.create({data:dados})).rejects.toThrow();
        await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT validar_sobreposicao");
        throw reverter;
      },{timeout:20_000});
    })).rejects.toBe(reverter);
    expect(await prisma.perfilProfissional.findUnique({where:{id},select:{id:true}})).toBeNull();
  },30_000);
});
