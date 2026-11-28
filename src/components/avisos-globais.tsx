import { useSyncExternalStore } from 'react';

import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';

import IconeInterface from './icone-interface';

import {
  inscreverAvisos,
  obterAvisoAtual,
  responderAviso,
} from '../utils/avisos';

const TITULOS_SUCESSO = [
  'sucesso',
  'rascunho salvo',
  'imagem aprovada',
  'relatório aprovado',
  'revisão salva',
  'relatório recuperado',
  'paciente cadastrado',
  'cadastro realizado',
  'alterações salvas',
  'perfil atualizado',
  'documento registrado',
  'termo registrado',
  'paciente arquivado',
  'paciente restaurado',
];

export default function AvisosGlobais() {
  const aviso = useSyncExternalStore(
    inscreverAvisos,
    obterAvisoAtual,
    obterAvisoAtual,
  );

  const { height } = useWindowDimensions();

  if (!aviso) return null;

  const tituloNormalizado =
    aviso.titulo.trim().toLowerCase();

  const possuiEscolha =
    aviso.botoes.length > 1;

  const destrutivo =
    aviso.botoes.some(
      botao => botao.style === 'destructive',
    );

  const sucesso =
    !possuiEscolha &&
    TITULOS_SUCESSO.includes(tituloNormalizado);

  const erro =
    !possuiEscolha &&
    /^(erro|falha|não foi possível)/i.test(
      aviso.titulo,
    );

  const corIcone = destrutivo || erro
    ? '#b91c1c'
    : sucesso
      ? '#15803d'
      : '#005088';

  const fundoIcone = destrutivo || erro
    ? '#fee2e2'
    : sucesso
      ? '#dcfce7'
      : '#e4eff6';

  function fechar() {
    if (!aviso) return;

    const indiceCancelar = aviso.botoes.findIndex(
      botao => botao.style === 'cancel',
    );

    if (indiceCancelar >= 0) {
      responderAviso(
        aviso.id,
        indiceCancelar,
      );

      return;
    }

    // Não executa uma ação importante
    // automaticamente ao fechar o modal.

    if (
      aviso.botoes.length === 1 &&
      !aviso.botoes[0].onPress &&
      aviso.botoes[0].style !== 'destructive'
    ) {
      responderAviso(aviso.id, 0);
    }
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={fechar}
    >
      <View style={styles.fundo}>
        <View
          style={[
            styles.modal,
            { maxHeight: Math.max(150, height - 40) },
          ]}
          accessibilityViewIsModal
        >
          <ScrollView
            key={aviso.id}
            bounces={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.conteudo}
          >
            <View style={[
              styles.icone,
              { backgroundColor: fundoIcone },
            ]}>
              <IconeInterface
                nome={
                  sucesso
                    ? 'confirmar'
                    : erro || destrutivo
                      ? 'ajuda'
                      : possuiEscolha
                        ? 'escudo'
                        : 'arquivo'
                }
                tamanho={30}
                cor={corIcone}
              />
            </View>

            <Text
              accessibilityRole="header"
              style={styles.titulo}
            >
              {aviso.titulo}
            </Text>

            {aviso.mensagem ? (
              <Text style={styles.mensagem}>
                {aviso.mensagem}
              </Text>
            ) : null}

            <View style={styles.divisor} />

            <View style={styles.acoes}>
              {aviso.botoes.map((botao, indice) => {
                const cancelar =
                  botao.style === 'cancel';

                const acaoDestrutiva =
                  botao.style === 'destructive';

                return (
                  <TouchableOpacity
                    key={indice}
                    accessibilityRole="button"
                    activeOpacity={0.8}
                    style={[
                      styles.botao,
                      cancelar
                        ? styles.botaoSecundario
                        : acaoDestrutiva
                          ? styles.botaoDestrutivo
                          : styles.botaoPrincipal,
                    ]}
                    onPress={() =>
                      responderAviso(
                        aviso.id,
                        indice,
                      )
                    }
                  >
                    <Text style={[
                      styles.botaoTexto,
                      cancelar
                        ? styles.textoSecundario
                        : styles.textoPrincipal,
                    ]}>
                      {
                        botao.text ||
                        (
                          cancelar
                            ? 'Cancelar'
                            : 'Entendido'
                        )
                      }
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.rodape}>
              <IconeInterface
                nome="avaliacao"
                tamanho={14}
                cor="#64748b"
              />

              <Text style={styles.rodapeTexto}>
                Avalia & Trata
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  modal: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#dbe4ec',
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 12,
  },

  conteudo: {
    padding: 26,
  },

  icone: {
    width: 62,
    height: 62,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },

  titulo: {
    color: '#163047',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 29,
    marginBottom: 10,
  },

  mensagem: {
    color: '#475569',
    fontSize: 14,
    lineHeight: 23,
  },

  divisor: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginTop: 22,
    marginBottom: 18,
  },

  acoes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },

  botao: {
    flexGrow: 1,
    flexBasis: 105,
    minHeight: 48,
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },

  botaoPrincipal: {
    backgroundColor: '#005088',
    borderColor: '#005088',
  },

  botaoSecundario: {
    backgroundColor: '#ffffff',
    borderColor: '#b7c9d5',
  },

  botaoDestrutivo: {
    backgroundColor: '#b91c1c',
    borderColor: '#b91c1c',
  },

  botaoTexto: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },

  textoPrincipal: {
    color: '#ffffff',
  },

  textoSecundario: {
    color: '#005088',
  },

  rodape: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 20,
  },

  rodapeTexto: {
    fontSize: 11,
    color: '#64748b',
  },
});
