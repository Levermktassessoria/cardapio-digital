// Declara <model-viewer> como elemento JSX válido — é um custom element
// registrado em runtime pela lib (ver carregamento preguiçoso em
// MenuView.tsx), o TypeScript não conhece ele por padrão. Só os atributos
// que de fato uso.
import type { DetailedHTMLProps, HTMLAttributes } from "react";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string;
        "ios-src"?: string | null;
        alt?: string;
        ar?: boolean;
        "camera-controls"?: boolean;
      };
    }
  }
}

export {};
