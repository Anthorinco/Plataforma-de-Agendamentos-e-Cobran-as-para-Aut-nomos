import { describe, expect, it } from "vitest";

import {
  formatarTelefoneVisual,
  normalizarTelefoneParaE164,
} from "../../src/compartilhado/telefone";
import { mascararTelefoneWhatsapp } from "../../src/modulos/agenda/regras";

describe("utilitários de telefone e E.164", () => {
  it("normaliza números com e sem DDI 55 para o padrão E.164", () => {
    expect(normalizarTelefoneParaE164("79996630993")).toBe("5579996630993");
    expect(normalizarTelefoneParaE164("(79) 99663-0993")).toBe("5579996630993");
    expect(normalizarTelefoneParaE164("+55 (79) 99663-0993")).toBe("5579996630993");
    expect(normalizarTelefoneParaE164("5579996630993")).toBe("5579996630993");
    expect(normalizarTelefoneParaE164("079996630993")).toBe("5579996630993");
    expect(normalizarTelefoneParaE164("7932111234")).toBe("557932111234");
    expect(normalizarTelefoneParaE164("")).toBe("");
  });

  it("formata visualmente números para exibição com DDD", () => {
    expect(formatarTelefoneVisual("5579996630993")).toBe("(79) 99663-0993");
    expect(formatarTelefoneVisual("79996630993")).toBe("(79) 99663-0993");
    expect(formatarTelefoneVisual("+55 (79) 99663-0993")).toBe("(79) 99663-0993");
    expect(formatarTelefoneVisual("079996630993")).toBe("(79) 99663-0993");
    expect(formatarTelefoneVisual("79")).toBe("(79");
    expect(formatarTelefoneVisual("799")).toBe("(79) 9");
    expect(formatarTelefoneVisual("557932111234")).toBe("(79) 3211-1234");
  });

  it("mascara telefones com e sem prefixo 55 corretamente", () => {
    expect(mascararTelefoneWhatsapp("5579996630993")).toBe("(79) 9****-0993");
    expect(mascararTelefoneWhatsapp("79996630993")).toBe("(79) 9****-0993");
    expect(mascararTelefoneWhatsapp("11999991234")).toBe("(11) 9****-1234");
    expect(mascararTelefoneWhatsapp("5511999991234")).toBe("(11) 9****-1234");
    expect(mascararTelefoneWhatsapp("7932111234")).toBe("(79) ****-1234");
    expect(mascararTelefoneWhatsapp("557932111234")).toBe("(79) ****-1234");
  });
});
