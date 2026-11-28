import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import BotaoRelatorioPdf, { gerarRelatorioPdf } from '../../components/botao-relatorio-pdf';
import ComparacaoConfiancaIA from '../../components/comparacao-confianca-ia';
import EditorMarcacoes from '../../components/editor-marcacoes';
import type { ImagensAvaliacao } from '../../components/fotografias-avaliacao';
import FotografiasAvaliacao from '../../components/fotografias-avaliacao';
import RelatorioCompleto from '../../components/relatorio-completo';
import { apiJson } from '../../config/cliente';
import type { RespostaEstruturadaIA } from '../../types/ia';
import { Aviso } from '../../utils/avisos';

type Relatorio = {
  id_relatorio: string;
  provedor: string;
  status: string;
  conteudo_editavel: RespostaEstruturadaIA;
  conteudo_original?: RespostaEstruturadaIA;
  alertas_validacao?: {
    codigo?: string;
    mensagem?: string;
    severidade?: string;
  }[];
  revisao_profissional_necessaria: boolean;
  data_aprovacao: string | null;
};

type Comparacao = {
  id_comparacao: string;
  criado_em: string | null;
  provedores_comparados?: string[];
  comparacao_multimodal: {
    componentes?: Record<
      string,
      {
        nome?: string;
        situacao_descritiva?: string;
        divergencia_status?: boolean;
        observacao_descritiva?: string;
      }
    >;
    observacao_metodologica?: string;
  };
};

type DisponibilidadeIA = {
  provedor: 'openai' | 'gemini' | 'kimi';
  estado: string;
  pode_recuperar: boolean;
  contexto_reconstruido: boolean;
};

const nomesProvedores05: Record<string, string> = {
  openai: 'OpenAI',
  gemini: 'Gemini',
  kimi: 'Kimi',
};

const estadosProvedores05: Record<string, string> = {
  disponivel: 'Relatório disponível',
  timeout: 'Tempo limite excedido',
  falha: 'Falha no processamento',
  sem_relatorio: 'Relatório não registrado',
  indisponivel: 'Sem resultado registrado',
};

const situacoesTimes05: Record<string, string> = {
  concordante_parcial: 'Concordância parcial',
  divergente: 'Divergente',
  inconclusiva: 'Inconclusiva',
};

type RespostaMarcacoes = {
  marcacoes_por_ia: ImagensAvaliacao['marcacoes_por_ia'];
};

export default function DetalheAvaliacaoScreen() {
  const { id, pacienteId, provedor } = useLocalSearchParams<{
    id: string;
    pacienteId?: string;
    provedor?: string;
  }>();

  const selecaoInicialAplicada = useRef('');

  const scrollResultados = useRef<import('react').ComponentRef<typeof ScrollView>>(null);
  const posicaoRelatorio = useRef(0);
  const [relatorios, setRelatorios] = useState<Relatorio[]>([]);
  const [imagens, setImagens] = useState<ImagensAvaliacao | null>(null);
  const [comparacoes, setComparacoes] = useState<Comparacao[]>([]);
  const [selecionado, setSelecionado] = useState('');
  const [descricao, setDescricao] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [gerandoMarcacoes, setGerandoMarcacoes] = useState(false);
  const [reprocessandoOpenAI, setReprocessandoOpenAI] = useState(false);
  const [verOriginal, setVerOriginal] = useState(false);
  const [erro, setErro] = useState('');

  const recuperacaoEmAndamento = useRef(false);

  const [disponibilidadeIA, setDisponibilidadeIA] =
    useState<DisponibilidadeIA[]>([]);

  const [recuperandoIA, setRecuperandoIA] =
    useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!id || !/^\d+$/.test(id)) {
      setErro('Avaliação inválida.');
      setCarregando(false);
      return;
    }

    setCarregando(true);
    setErro('');
    setDisponibilidadeIA([]);

    try {
      const [respostaRelatorios, respostaComparacoes, fotos, marcacoes] =
        await Promise.all([
          apiJson<{ relatorios: Relatorio[] }>(`/analises/${id}/relatorios`),
          apiJson<{ comparacoes: { id_comparacao: string }[] }>(
            `/analises/${id}/comparacoes`,
          ),
          pacienteId
            ? apiJson<ImagensAvaliacao>(
                `/pacientes/${pacienteId}/analises/${id}/imagens`,
              ).catch(() => null)
            : Promise.resolve(null),
          pacienteId
            ? apiJson<RespostaMarcacoes>(
                `/pacientes/${pacienteId}/analises/${id}/marcacoes`,
              ).catch(() => null)
            : Promise.resolve(null),
        ]);

      setImagens(fotos ? { ...fotos, ...(marcacoes || {}) } : null);

      const relatoriosRecebidos = respostaRelatorios.relatorios || [];
      setRelatorios(relatoriosRecebidos);

      const chaveSelecao = `${id}:${provedor || ''}`;

      if (provedor && selecaoInicialAplicada.current !== chaveSelecao) {
        const inicial = relatoriosRecebidos.find(item => item.provedor === provedor);

        if (inicial) {
          selecaoInicialAplicada.current = chaveSelecao;
          setSelecionado(inicial.provedor);
          setVerOriginal(false);
          setDescricao(inicial.conteudo_editavel?.conteudo_descricao || '');
        }
      }

      const disponibilidade = await apiJson<{
        provedores: DisponibilidadeIA[];
      }>(
        '/analises/' + id + '/disponibilidade-ias',
        { cache: 'no-store' },
      ).catch(() => null);

      setDisponibilidadeIA(
        disponibilidade?.provedores || [],
      );

      const primeiraComparacao = respostaComparacoes.comparacoes?.[0];

      if (primeiraComparacao) {
        const detalhes = await apiJson<Comparacao>(
          `/analises/${id}/comparacoes/${primeiraComparacao.id_comparacao}`,
        );
        setComparacoes([detalhes]);
      } else {
        setComparacoes([]);
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao carregar relatórios.');
    } finally {
      setCarregando(false);
    }
  }, [id, pacienteId, provedor]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  const atualizarFotografias = async () => {
    if (!pacienteId || !id) return;

    try {
      const [fotos, marcacoes] = await Promise.all([
        apiJson<ImagensAvaliacao>(
          `/pacientes/${pacienteId}/analises/${id}/imagens`,
        ),
        apiJson<RespostaMarcacoes>(
          `/pacientes/${pacienteId}/analises/${id}/marcacoes`,
        ).catch(() => null),
      ]);

      setImagens({ ...fotos, ...(marcacoes || {}) });
    } catch (e) {
      Aviso.alert(
        'Fotografias',
        e instanceof Error ? e.message : 'Não foi possível atualizar as imagens.',
      );
    }
  };

  const gerarMarcacoes = async () => {
    if (!pacienteId || !id) return;

    setGerandoMarcacoes(true);

    try {
      const dados = await apiJson<RespostaMarcacoes>(
        `/pacientes/${pacienteId}/analises/${id}/marcacoes/gerar`,
        { method: 'POST' },
      );

      setImagens(anterior => anterior ? { ...anterior, ...dados } : anterior);
    } catch (e) {
      Aviso.alert(
        'Marcações',
        e instanceof Error ? e.message : 'Não foi possível gerar as imagens.',
      );
    } finally {
      setGerandoMarcacoes(false);
    }
  };

  const reprocessarOpenAI = async () => {
    if (!pacienteId || !id) return;

    setReprocessandoOpenAI(true);

    try {
      const resposta = await apiJson<{
        total_regioes: number;
        mensagem: string;
      }>(
        `/pacientes/${pacienteId}/analises/${id}/marcacoes/openai/reprocessar`,
        { method: 'POST' },
      );

      if (resposta.total_regioes > 0) {
        const imagensMarcadas = await apiJson<RespostaMarcacoes>(
          `/pacientes/${pacienteId}/analises/${id}/marcacoes/gerar`,
          { method: 'POST' },
        );

        setImagens(anterior =>
          anterior ? { ...anterior, ...imagensMarcadas } : anterior,
        );

        await atualizarFotografias();

        Aviso.alert(
          'OpenAI — proposta complementar',
          `${resposta.total_regioes} região(ões) proposta(s). Confira os contornos e reabra o relatório para importá-los no editor. O T.I.M.E.S. original foi preservado.`,
        );
      } else {
        await atualizarFotografias();
        Aviso.alert('Sem coordenadas', resposta.mensagem);
      }
    } catch (e) {
      Aviso.alert(
        'OpenAI',
        e instanceof Error ? e.message : 'Falha ao tentar obter contornos.',
      );
    } finally {
      setReprocessandoOpenAI(false);
    }
  };

  const recuperarRelatorioIA = (
    item: DisponibilidadeIA,
  ) => {
    if (
      !id ||
      !item.pode_recuperar ||
      recuperacaoEmAndamento.current
    ) return;

    const nome =
      nomesProvedores05[item.provedor] ||
      item.provedor;

    Aviso.alert(
      'Recuperar relatório — ' + nome,
      'A fotografia e o contexto clínico serão enviados novamente somente para ' +
        nome +
        '. Os relatórios existentes serão preservados. ' +
        'Salve eventuais edições antes de continuar.' +
        (
          item.contexto_reconstruido
            ? ' Os dados clínicos serão reconstruídos a partir do registro salvo.'
            : ''
        ),
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar envio',
          onPress: async () => {
            if (recuperacaoEmAndamento.current) return;

            recuperacaoEmAndamento.current = true;
            setRecuperandoIA(item.provedor);

            try {
              const resposta = await apiJson<{
                sucesso: boolean;
                estado: string;
                comparacao_atualizada?: boolean;
              }>(
                '/analises/' + id +
                  '/reprocessar/' + item.provedor +
                  '?confirmar_envio=true',
                { method: 'POST' },
              );

              await carregar();

              if (resposta.sucesso) {
                Aviso.alert(
                  'Relatório recuperado',
                  nome +
                    ' concluiu a análise. Os relatórios anteriores foram preservados. ' +
                    (
                      resposta.comparacao_atualizada
                        ? 'A comparação foi atualizada.'
                        : 'A comparação ainda não foi atualizada.'
                    ) +
                    ' Confira as marcações e realize a revisão profissional.',
                );
              } else {
                Aviso.alert(
                  'Análise indisponível',
                  estadosProvedores05[resposta.estado] ||
                    'Não foi possível recuperar o relatório.',
                );
              }

            } catch (e) {
              await carregar();

              Aviso.alert(
                'Recuperação',
                e instanceof Error
                  ? e.message
                  : 'Não foi possível recuperar a análise.',
              );
            } finally {
              recuperacaoEmAndamento.current = false;
              setRecuperandoIA(null);
            }
          },
        },
      ],
    );
  };

  const selecionar = (relatorio: Relatorio) => {
    setSelecionado(relatorio.provedor);
    setVerOriginal(false);
    setDescricao(relatorio.conteudo_editavel?.conteudo_descricao || '');
  };

  const relatorioAtual = relatorios.find(relatorio => relatorio.provedor === selecionado);

  const salvar = async () => {
    if (!relatorioAtual || !descricao.trim() || relatorioAtual.status === 'aprovado') {
      return;
    }

    setSalvando(true);

    try {
      await apiJson(`/analises/${id}/relatorios/${selecionado}`, {
        method: 'PATCH',
        body: JSON.stringify({
          campo: 'conteudo_descricao',
          novo_valor: descricao.trim(),
        }),
      });

      await carregar();
      Aviso.alert('Salvo', 'Revisão salva com sucesso.');
    } catch (e) {
      Aviso.alert('Erro', e instanceof Error ? e.message : 'Falha ao salvar.');
    } finally {
      setSalvando(false);
    }
  };

  const gerarPdfAoAprovar = Platform.OS === 'web' && Boolean(id && pacienteId);

  const aprovar = () => {
    if (salvando || !relatorioAtual || relatorioAtual.status === 'aprovado') return;

    const descricaoSalva = relatorioAtual.conteudo_editavel.conteudo_descricao || '';

    if (descricao.trim() !== descricaoSalva.trim()) {
      Aviso.alert('Revisão pendente', 'Clique em Salvar revisão antes de aprovar o relatório.');
      return;
    }

    Aviso.alert(
      'Confirmar aprovação',
      'Você revisou o relatório e deseja aprová-lo como profissional responsável?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: gerarPdfAoAprovar ? 'Confirmar e Gerar Relatório' : 'Aprovar',
          onPress: async () => {
            setSalvando(true);

            try {
              const resposta = await apiJson<{ relatorio: Relatorio }>(
                '/analises/' + id + '/relatorios/' + relatorioAtual.provedor + '/aprovar',
                { method: 'POST' },
              );

              const aprovado = resposta.relatorio;

              setRelatorios(anteriores => anteriores.map(item =>
                item.provedor === aprovado.provedor ? aprovado : item,
              ));

              if (!gerarPdfAoAprovar || !pacienteId) {
                Aviso.alert('Aprovado', 'Relatório aprovado com sucesso.');
                return;
              }

              try {
                await gerarRelatorioPdf({
                  analiseId: id,
                  pacienteId,
                  provedor: aprovado.provedor,
                  aprovadoEm: aprovado.data_aprovacao,
                  relatorio: aprovado.conteudo_editavel,
                });
              } catch (erro) {
                const detalhe = erro instanceof Error ? erro.message : 'Tente novamente.';
                Aviso.alert('Relatório aprovado', detalhe + ' Use Gerar PDF para exportar novamente.');
              }
            } catch (erro) {
              Aviso.alert('Falha ao aprovar', erro instanceof Error ? erro.message : 'Tente novamente.');
            } finally {
              setSalvando(false);
            }
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      ref={scrollResultados}
      style={styles.pagina05B}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.cabecalhoResultados05B}>
        <Text style={styles.textoCabecalho05B}>
          Avalia & Trata — Resultados
        </Text>

        <Text style={styles.tituloCabecalho05B}>
          Avaliação nº {id}
        </Text>

        {pacienteId ? (
          <Text style={styles.textoCabecalho05B}>
            Prontuário nº {pacienteId}
          </Text>
        ) : null}

        <Text style={styles.textoCabecalho05B}>
          Análises automatizadas e revisão profissional.
        </Text>
      </View>

      {!carregando && !erro ? (
        <View style={styles.resumo05B}>
          {[
            {
              titulo: 'Modelos disponíveis',
              valor: relatorios.length + '/3',
            },
            {
              titulo: 'Relatórios aprovados',
              valor: String(
                relatorios.filter(
                  item => item.status === 'aprovado'
                ).length
              ),
            },
            {
              titulo: 'Aguardando aprovação',
              valor: String(
                relatorios.filter(
                  item => item.status !== 'aprovado'
                ).length
              ),
            },
          ].map(item => (
            <View
              key={item.titulo}
              style={styles.indicador05B}
            >
              <Text style={styles.valorIndicador05B}>
                {item.valor}
              </Text>
              <Text style={styles.rotuloIndicador05B}>
                {item.titulo}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {carregando ? <ActivityIndicator color="#005088" size="large" /> : null}
      {erro ? <Text style={styles.erro}>{erro}</Text> : null}

      {!carregando && !erro ? (
        <ComparacaoConfiancaIA
          relatorios={relatorios}
          renderAcoes={nome => {
            const item = disponibilidadeIA.find(
              entrada => entrada.provedor === nome,
            );

            const relatorio = relatorios.find(
              entrada => entrada.provedor === nome,
            );

            const disponivel = Boolean(relatorio);

            const processando =
              recuperandoIA === nome;

            const estado = disponivel
              ? 'Relatório disponível'
              : item
                ? estadosProvedores05[item.estado] ||
                  'Relatório indisponível'
                : 'Sem relatório registrado';

            return (
              <>
                <Text style={[
                  styles.estadoDisponibilidade05,
                  {
                    color: disponivel
                      ? '#15803d'
                      : '#92400e',
                  },
                ]}>
                  {processando
                    ? 'Recuperando análise...'
                    : estado}
                </Text>

                {relatorio ? (
                  <>
                    <Text style={styles.menor}>
                      {relatorio.status === 'aprovado'
                        ? 'Relatório aprovado'
                        : relatorio.status === 'em_edicao'
                          ? 'Revisão em andamento'
                          : 'Aguardando revisão profissional'}
                    </Text>

                    <TouchableOpacity
                      accessibilityRole="button"
                      disabled={
                        salvando ||
                        recuperandoIA !== null ||
                        gerandoMarcacoes ||
                        reprocessandoOpenAI
                      }
                      style={[
                        styles.botaoRecuperar05,
                        selecionado === nome &&
                          styles.botaoSelecionado05B,
                      ]}
                      onPress={() => {
                        if (selecionado !== nome) {
                          selecionar(relatorio);
                        }

                        scrollResultados.current?.scrollTo({
                          y: Math.max(
                            0,
                            posicaoRelatorio.current - 12,
                          ),
                          animated: true,
                        });
                      }}
                    >
                      <Text style={styles.textoRecuperar05}>
                        {relatorio.status === 'aprovado'
                          ? 'Consultar relatório aprovado'
                          : selecionado === nome
                            ? 'Continuar revisão'
                            : 'Selecionar para revisão'}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : item?.pode_recuperar ? (
                  <TouchableOpacity
                    accessibilityRole="button"
                    disabled={
                      recuperandoIA !== null ||
                      salvando ||
                      gerandoMarcacoes ||
                      reprocessandoOpenAI
                    }
                    style={[
                      styles.botaoRecuperar05,
                      recuperandoIA !== null &&
                        { opacity: 0.6 },
                    ]}
                    onPress={() =>
                      recuperarRelatorioIA(item)
                    }
                  >
                    {processando ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={styles.textoRecuperar05}>
                        Tentar novamente
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.menor}>
                    Recuperação indisponível para este registro.
                  </Text>
                )}
              </>
            );
          }}
        />
      ) : null}

      {recuperandoIA ? (
        <View style={styles.card}>
          <ActivityIndicator color="#005088" />
          <Text style={styles.menor}>
            Mantenha esta tela aberta durante a recuperação.
          </Text>
        </View>
      ) : null}

      {!carregando && !erro && !disponibilidadeIA.length ? (
        <Text style={styles.menor}>
          Não foi possível consultar a disponibilidade
          detalhada dos modelos.
        </Text>
      ) : null}

      {!carregando && !erro && imagens ? (
        <FotografiasAvaliacao
          alertasContornos={Object.fromEntries(
            relatorios.map(relatorio => [
              relatorio.provedor.toLowerCase(),
              (
                (relatorio.conteudo_original ?? relatorio.conteudo_editavel)
                  ?.marcacoes_imagem?.limitacoes ?? []
              ).filter(aviso => aviso.startsWith('[AUDITORIA_CONTORNO]')),
            ]),
          )}
          imagens={imagens}
          onAtualizar={atualizarFotografias}
          onGerar={gerarMarcacoes}
          gerando={gerandoMarcacoes}
          onReprocessarOpenAI={reprocessarOpenAI}
          reprocessandoOpenAI={reprocessandoOpenAI}
        />
      ) : null}

      {!carregando && !erro && pacienteId && id ? (
        <View>
          <Text style={styles.secao}>
            Revisão profissional da imagem
          </Text>

          <EditorMarcacoes
            pacienteId={pacienteId}
            analiseId={id}
          />
        </View>
      ) : null}

      <View
        onLayout={evento => {
          posicaoRelatorio.current =
            evento.nativeEvent.layout.y;
        }}
      >
        <Text style={styles.secao}>
          Revisão do relatório profissional
        </Text>

        {!carregando && !erro && !relatorioAtual ? (
          <View style={styles.card}>
            <Text style={styles.menor}>
              Selecione um dos relatórios disponíveis
              nos cartões acima para consultar os
              resultados e realizar a revisão.
            </Text>
          </View>
        ) : null}
      </View>

      {!carregando && !erro && relatorioAtual ? (
        <View style={styles.card}>
          <Text style={styles.subtitulo}>
            Descrição — {relatorioAtual.provedor.toUpperCase()}
          </Text>

          <TextInput
            style={styles.input}
            multiline
            textAlignVertical="top"
            value={descricao}
            onChangeText={setDescricao}
            editable={relatorioAtual.status !== 'aprovado' && !salvando}
          />

          <RelatorioCompleto
            resposta={relatorioAtual.conteudo_editavel}
            mostrarDescricao={false}
          />

          {relatorioAtual.alertas_validacao?.length ? (
            <View style={styles.alertasTecnicos06}>
              <Text style={styles.tituloAlerta06}>
                Alertas de validação técnica
              </Text>

              <Text style={styles.menor}>
                Confira os alertas antes da aprovação.
                Eles não representam uma confirmação clínica.
              </Text>

              {relatorioAtual.alertas_validacao.map((alerta, indice) => (
                <Text key={indice} style={styles.menor}>
                  • {alerta.codigo || 'Alerta'} ({alerta.severidade || 'revisão'}):{' '}
                  {alerta.mensagem || 'Sem descrição'}
                </Text>
              ))}
            </View>
          ) : null}

          {relatorioAtual.conteudo_original ? (
            <>
              <TouchableOpacity
                style={styles.item}
                onPress={() => setVerOriginal(anterior => !anterior)}
                accessibilityRole="button"
              >
                <Text style={styles.subtitulo}>
                  {verOriginal ? '▾ Ocultar' : '▸ Consultar'} relatório original da IA
                </Text>
              </TouchableOpacity>

              {verOriginal ? (
                <RelatorioCompleto resposta={relatorioAtual.conteudo_original} />
              ) : null}
            </>
          ) : null}

          {relatorioAtual.status === 'aprovado' ? (
            <>
              <View style={styles.aprovacaoConcluida06}>
                <Text style={styles.aprovado}>
                  Relatório aprovado
                </Text>

                <Text style={styles.menor}>
                  A edição está bloqueada.
                  O documento pode ser consultado e exportado.
                </Text>
              </View>

              {id && pacienteId ? (
                <BotaoRelatorioPdf
                  analiseId={id}
                  pacienteId={pacienteId}
                  provedor={relatorioAtual.provedor}
                  aprovadoEm={relatorioAtual.data_aprovacao}
                  relatorio={relatorioAtual.conteudo_editavel}
                />
              ) : null}
            </>
          ) : (
            <>
              <View style={styles.orientacaoRevisao06}>
                <Text style={styles.subtitulo}>
                  Finalizar revisão profissional
                </Text>

                <Text style={styles.menor}>
                  Confira o conteúdo e salve eventuais alterações
                  antes de aprovar o relatório.
                </Text>

                <Text style={styles.menor}>
                  A aprovação do relatório é independente
                  da aprovação das marcações da fotografia.
                </Text>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.botaoSecundario06,
                  salvando && { opacity: 0.5 },
                ]}
                onPress={salvar}
                disabled={salvando}
              >
                <Text style={styles.textoSecundario06}>
                  {salvando ? 'Aguarde...' : 'Salvar revisão'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.botao,
                  salvando && { opacity: 0.5 },
                ]}
                onPress={aprovar}
                disabled={salvando}
              >
                <Text style={styles.botaoTexto}>
                  {gerarPdfAoAprovar ? 'Confirmar e Gerar Relatório' : 'Aprovar relatório'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          <Text style={styles.menor}>
            O profissional é responsável pela aprovação. O texto da IA pode conter erros.
          </Text>
        </View>
      ) : null}

      <Text style={styles.secao}>Comparação T.I.M.E.S.</Text>

      {!carregando && !comparacoes.length ? (
        <Text style={styles.menor}>Nenhuma comparação disponível nesta avaliação.</Text>
      ) : null}

      {(!carregando && !erro ? comparacoes : []).map(comparacao => (
        <View key={comparacao.id_comparacao} style={styles.card}>
          {comparacao.provedores_comparados?.length ? (
            <Text style={styles.menor}>
              Modelos comparados: {
                comparacao.provedores_comparados
                  .map(nome => nomesProvedores05[nome] || nome)
                  .join(', ')
              }
            </Text>
          ) : null}

          {Object.entries(
            comparacao.comparacao_multimodal?.componentes || {},
          ).sort(
            ([a], [b]) =>
              'TIMES'.indexOf(a) -
              'TIMES'.indexOf(b),
          ).map(
            ([letra, item]) => (
              <View
                key={letra}
                style={styles.componenteTimes05B}
              >
                <View style={styles.tituloTimes05B}>
                  <View style={styles.letraTimes05B}>
                    <Text style={styles.textoLetraTimes05B}>
                      {letra}
                    </Text>
                  </View>

                  <Text style={[
                    styles.subtitulo,
                    { flex: 1 },
                  ]}>
                    {item.nome || letra}
                  </Text>
                </View>
                <Text style={styles.menor}>
                  Situação descritiva: {
                    situacoesTimes05[
                      item.situacao_descritiva || ''
                    ] || 'Inconclusiva'
                  }
                </Text>
                <Text style={styles.menor}>
                  Diferença no estado de avaliação: {item.divergencia_status ? 'Sim' : 'Não'}
                </Text>
                <Text style={styles.menor}>{item.observacao_descritiva || ''}</Text>
              </View>
            ),
          )}

          <Text style={styles.menor}>
            {comparacao.comparacao_multimodal?.observacao_metodologica || ''}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  alertasTecnicos06: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#f0d89c',
    borderRadius: 10,
    padding: 16,
    marginVertical: 14,
  },

  tituloAlerta06: {
    color: '#92400e',
    fontWeight: '700',
    fontSize: 15,
    marginBottom: 8,
  },

  orientacaoRevisao06: {
    borderTopWidth: 1,
    borderTopColor: '#dbe4ec',
    paddingTop: 18,
    marginTop: 14,
    marginBottom: 14,
    gap: 5,
  },

  botaoSecundario06: {
    borderWidth: 1,
    borderColor: '#005088',
    backgroundColor: '#ffffff',
    borderRadius: 9,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
    marginBottom: 10,
  },

  textoSecundario06: {
    color: '#005088',
    fontWeight: '700',
    fontSize: 14,
  },

  aprovacaoConcluida06: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    padding: 16,
    marginVertical: 12,
  },

  pagina05B: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },

  cabecalhoResultados05B: {
    backgroundColor: '#005088',
    borderRadius: 14,
    padding: 22,
    gap: 8,
    marginBottom: 16,
  },

  tituloCabecalho05B: {
    fontSize: 25,
    fontWeight: '700',
    color: '#ffffff',
  },

  textoCabecalho05B: {
    color: '#dce9f2',
    fontSize: 13,
    lineHeight: 20,
  },

  resumo05B: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },

  indicador05B: {
    flex: 1,
    flexBasis: 95,
    minWidth: 0,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dbe4ec',
    borderRadius: 12,
    alignItems: 'center',
    padding: 14,
    gap: 7,
  },

  valorIndicador05B: {
    fontSize: 23,
    fontWeight: '700',
    color: '#005088',
  },

  rotuloIndicador05B: {
    color: '#64748b',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },

  botaoSelecionado05B: {
    backgroundColor: '#003b65',
  },

  componenteTimes05B: {
    backgroundColor: '#f5f9fc',
    borderWidth: 1,
    borderColor: '#dbe4ec',
    borderRadius: 10,
    padding: 14,
    marginVertical: 5,
  },

  tituloTimes05B: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },

  letraTimes05B: {
    width: 34,
    height: 34,
    backgroundColor: '#005088',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  textoLetraTimes05B: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 16,
  },

  gradeDisponibilidade05: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginVertical: 14,
  },

  cardDisponibilidade05: {
    flexGrow: 1,
    flexBasis: 230,
    minWidth: 0,
    backgroundColor: '#f5f9fc',
    borderWidth: 1,
    borderColor: '#ccdfec',
    borderRadius: 12,
    padding: 16,
    gap: 10,
  },

  estadoDisponibilidade05: {
    fontSize: 13,
    fontWeight: '700',
  },

  botaoRecuperar05: {
    minHeight: 46,
    backgroundColor: '#005088',
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },

  textoRecuperar05: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },

  container: {
    width: '100%',
    maxWidth: 1240,
    alignSelf: 'center',
    padding: 18,
    paddingBottom: 60,
    flexGrow: 1,
  },
  titulo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#005088',
    marginBottom: 8,
  },
  secao: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#005088',
    marginTop: 18,
    marginBottom: 10,
  },
  subtitulo: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#005088',
    marginBottom: 5,
  },
  menor: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginBottom: 5,
  },
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
  },
  ativo: {
    borderColor: '#005088',
    backgroundColor: '#eff6ff',
  },
  item: {
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingBottom: 8,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#fff',
    borderRadius: 8,
    minHeight: 150,
    padding: 12,
    marginBottom: 10,
  },
  botao: {
    backgroundColor: '#005088',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
  botaoTexto: {
    color: '#fff',
    fontWeight: 'bold',
  },
  erro: {
    color: '#b91c1c',
    marginBottom: 10,
  },
  aprovado: {
    color: '#15803d',
    fontWeight: 'bold',
    marginBottom: 10,
  },
});