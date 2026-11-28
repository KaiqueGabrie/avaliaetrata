import type { AlertButton } from 'react-native';

export type AvisoRegistro = {
  id: number;
  titulo: string;
  mensagem?: string;
  botoes: AlertButton[];
};

let proximoId = 1;

let fila: AvisoRegistro[] = [];

const ouvintes = new Set<() => void>();

function notificar() {
  ouvintes.forEach(ouvinte => ouvinte());
}

export function inscreverAvisos(ouvinte: () => void) {
  ouvintes.add(ouvinte);

  return () => {
    ouvintes.delete(ouvinte);
  };
}

export function obterAvisoAtual(): AvisoRegistro | null {
  return fila[0] ?? null;
}

export function responderAviso(
  id: number,
  indice: number,
) {
  const aviso = fila[0];

  if (!aviso || aviso.id !== id) return;

  const botao = aviso.botoes[indice];

  if (!botao) return;

  fila = fila.slice(1);

  notificar();

  botao.onPress?.();
}

export const Aviso = {
  alert(
    titulo: string,
    mensagem?: string,
    botoes?: AlertButton[],
  ): void {
    const opcoes = botoes?.length
      ? botoes.map(botao => ({ ...botao }))
      : [{ text: 'Entendido' }];

    fila = [
      ...fila,
      {
        id: proximoId++,
        titulo,
        mensagem,
        botoes: opcoes,
      },
    ];

    notificar();
  },
};
