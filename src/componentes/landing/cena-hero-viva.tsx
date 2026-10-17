import type { ReactNode } from "react";

type CenaHeroVivaProps = Readonly<{
  children: ReactNode;
}>;

export function CenaHeroViva({ children }: CenaHeroVivaProps) {
  return (
    <div
      data-home-palco
      className="home-cena home-palco-hero relative aspect-[3/2] overflow-hidden bg-muted lg:aspect-square"
    >
      <div className="home-cena-camada-foto absolute inset-0">
        {children}
      </div>

      {/* Vinheta editorial e iluminação reativa ao cursor/toque */}
      <div
        aria-hidden="true"
        className="home-cena-atmosfera pointer-events-none absolute inset-0"
      />
    </div>
  );
}
