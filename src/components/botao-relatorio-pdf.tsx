
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { apiJson } from '../config/cliente';
import type { RespostaEstruturadaIA } from '../types/ia';
import type { AnaliseResumo, Paciente } from '../types/paciente';
import { formatarData } from '../types/paciente';
import { Aviso } from '../utils/avisos';

import IconeInterface from './icone-interface';

import type {
  ImagensAvaliacao,
  MarcacaoIA,
} from './fotografias-avaliacao';

type Props = {
  analiseId: string;
  pacienteId: string;
  provedor: string;
  aprovadoEm: string | null;
  relatorio: RespostaEstruturadaIA;
};

type PerfilProfissional = {
  id_enfermeiro: number;
  nome: string;
  registro_coren: string | null;
  instituicao_saude: string | null;
};

type RelatorioPersistido = {
  id_relatorio: string;
  id_analise_fk: number;
  provedor: string;
  status: string;
  conteudo_editavel: RespostaEstruturadaIA;
  profissional_responsavel_fk: number | null;
  data_aprovacao: string | null;
  alertas_validacao?: {
    codigo?: string;
    mensagem?: string;
    severidade?: string;
  }[];
};

type DadosEditor = {
  revisao: {
    versao?: number;
    status: string;
    provedor_base: string;
    imagem_url?: string | null;
    estatisticas?: {
      disponivel: boolean;
      percentuais?: Record<string, number> | null;
    } | null;
  } | null;
};

type RespostaMarcacoes = {
  marcacoes_por_ia?: Record<string, MarcacaoIA>;
};

type DadosDocumento = {
  analiseId: string;
  paciente: Paciente;
  profissional: PerfilProfissional;
  avaliacao: AnaliseResumo;
  registro: RelatorioPersistido;
  imagens: ImagensAvaliacao;
  revisao: DadosEditor['revisao'];
  marcacao?: MarcacaoIA;
};

const COR_PRINCIPAL = '#005088';

const modelos: Record<string, {
  ia: string;
  provedor: string;
}> = {
  gemini: {
    ia: 'Gemini',
    provedor: 'Google',
  },
  openai: {
    ia: 'OpenAI',
    provedor: 'OpenAI',
  },
  kimi: {
    ia: 'Kimi',
    provedor: 'Moonshot AI',
  },
};

const rotulos: Record<string, string> = {
  avaliavel: 'Avaliável',
  parcialmente_avaliavel: 'Parcialmente avaliável',
  nao_avaliavel: 'Não avaliável',
  nao_classificado: 'Não classificado',
  granulacao: 'Granulação',
  esfacelo: 'Esfacelo',
  necrose: 'Necrose',
  alta: 'Alta',
  moderada: 'Moderada',
  baixa: 'Baixa',
  sucesso: 'Sucesso',
  erro: 'Erro',
  manual: 'Marcação manual',
  aprovado: 'Aprovado',
  rascunho_para_revisao: 'Rascunho para revisão',
  aparencia_visual_nao_confirmada:
    'Aparência visual não confirmada',
  localizacao: 'Localização anatômica',
  comprimento: 'Comprimento',
  largura: 'Largura',
  tipo_exsudato: 'Tipo de exsudato',
  odor: 'Odor',
  nivel_dor: 'Nível de dor',
  queixa_principal: 'Queixa principal',
  observacoes: 'Observações clínicas',
};

const entidades: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function textoHtml(valor: unknown): string {
  const texto =
    valor === null ||
    valor === undefined ||
    valor === ''
      ? 'Não informado'
      : String(valor);

  return texto.replace(
    /[&<>"']/g,
    caractere => entidades[caractere],
  );
}

function rotulo(valor: unknown): string {
  if (
    valor === null ||
    valor === undefined ||
    valor === ''
  ) {
    return 'Não informado';
  }

  return rotulos[String(valor)] || String(valor);
}

function numero(valor: unknown): string {
  if (
    typeof valor !== 'number' ||
    !Number.isFinite(valor)
  ) {
    return 'Não informado';
  }

  return valor.toLocaleString('pt-BR', {
    maximumFractionDigits: 2,
  });
}

function medida(
  valor: unknown,
  unidade: string,
): string {
  if (
    valor === null ||
    valor === undefined ||
    valor === ''
  ) {
    return 'Não informada';
  }

  if (typeof valor === 'number') {
    return Number.isFinite(valor)
      ? numero(valor) + unidade
      : 'Não informada';
  }

  const texto = String(valor).trim();

  if (/^\d+(?:[.,]\d+)?$/.test(texto)) {
    return texto.replace('.', ',') + unidade;
  }

  return texto;
}

function percentualValido(
  valor: unknown,
): valor is number {
  return (
    typeof valor === 'number' &&
    Number.isFinite(valor) &&
    valor >= 0 &&
    valor <= 100
  );
}

function nomeModelo(provedor: string) {
  return modelos[provedor.toLowerCase()]?.ia ||
    rotulo(provedor);
}

function urlDaImagem(
  url?: string | null,
): string | null {
  if (!url) return null;

  try {
    const endereco = new URL(url);

    return endereco.protocol === 'https:'
      ? endereco.href
      : null;
  } catch {
    return null;
  }
}

function campo(
  titulo: string,
  valor: unknown,
): string {
  return `
    <div class="campo">
      <span class="rotulo">
        ${textoHtml(titulo)}
      </span>
      <div class="valor">
        ${textoHtml(valor)}
      </div>
    </div>
  `;
}

function paragrafo(
  titulo: string,
  valor: unknown,
): string {
  return `
    <div class="paragrafo">
      <strong>${textoHtml(titulo)}</strong>
      <p>${textoHtml(valor)}</p>
    </div>
  `;
}

function listaHtml(
  titulo: string,
  itens?: string[] | null,
  classe = '',
): string {
  if (!Array.isArray(itens) || !itens.length) {
    return '';
  }

  return `
    <div class="grupo ${classe}">
      <h4>${textoHtml(titulo)}</h4>
      <ul>
        ${itens.map(item => `
          <li>${textoHtml(item)}</li>
        `).join('')}
      </ul>
    </div>
  `;
}

function secao(
  indice: string,
  titulo: string,
  conteudo: string,
): string {
  return `
    <section>
      <h2>
        <span class="numero-secao">
          ${textoHtml(indice)}
        </span>
        ${textoHtml(titulo)}
      </h2>
      ${conteudo}
    </section>
  `;
}

function fotografia(
  titulo: string,
  url: string | null,
  legenda: string,
): string {
  return `
    <figure class="fotografia">
      <h3>${textoHtml(titulo)}</h3>

      ${url
        ? `
          <img
            src="${textoHtml(url)}"
            alt="${textoHtml(titulo)}"
            referrerpolicy="no-referrer"
          >
        `
        : `
          <div class="imagem-indisponivel">
            Fotografia indisponível
          </div>
        `
      }

      <figcaption>
        ${textoHtml(legenda)}
      </figcaption>
    </figure>
  `;
}

function montarProporcoes(
  revisao: DadosEditor['revisao'],
): string {
  if (
    revisao?.status !== 'aprovado' ||
    !revisao.estatisticas?.disponivel
  ) {
    return `
      <div class="nota">
        Proporções indisponíveis sem
        segmentação aprovada.
      </div>
    `;
  }

  const percentuais =
    revisao.estatisticas.percentuais || {};

  const classes = [
    'granulacao',
    'esfacelo',
    'necrose',
    'nao_classificado',
  ];

  const cores: Record<string, string> = {
    granulacao: '#b91c1c',
    esfacelo: '#ca8a04',
    necrose: '#334155',
    nao_classificado: '#94a3b8',
  };

  const linhas = classes.map(classe => {
    const valor = percentuais[classe];

    const exibicao = percentualValido(valor)
      ? numero(valor) + '%'
      : 'Indisponível';

    return `
      <tr>
        <td>
          <span
            class="amostra"
            style="background:${cores[classe]}"
          ></span>
          ${textoHtml(rotulo(classe))}
        </td>
        <td>
          ${textoHtml(exibicao)}
        </td>
        <td class="coluna-barra">
          ${percentualValido(valor)
            ? `
              <div class="barra">
                <div
                  class="preenchimento"
                  style="
                    width:${valor}%;
                    background:${cores[classe]}
                  "
                ></div>
              </div>
            `
            : ''
          }
        </td>
      </tr>
    `;
  }).join('');

  return `
    <article class="card">
      <h3>Proporções da imagem aprovada</h3>

      <table>
        <thead>
          <tr>
            <th>Classe</th>
            <th>Proporção</th>
            <th>Distribuição</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>

      <p class="legenda">
        Percentual de pixels dentro do
        contorno revisado pelo profissional.
        Não representa profundidade,
        diagnóstico ou área física em cm².
      </p>
    </article>
  `;
}

function montarTimes(
  relatorio: RespostaEstruturadaIA,
): string {
  const componentes = [
    ...(relatorio.avaliacao_times || []),
  ].sort(
    (a, b) =>
      'TIMES'.indexOf(a.componente) -
      'TIMES'.indexOf(b.componente),
  );

  if (!componentes.length) {
    return `
      <div class="nota">
        Componentes T.I.M.E.S. indisponíveis.
      </div>
    `;
  }

  return componentes.map(item => `
    <article class="card times">
      <div class="times-cabecalho">
        <span class="letra-times">
          ${textoHtml(item.componente)}
        </span>
        <div>
          <h3>${textoHtml(item.nome)}</h3>
          <span class="estado">
            ${textoHtml(rotulo(item.status))}
          </span>
        </div>
      </div>

      ${listaHtml(
        'Observações visuais',
        item.observacoes_visuais,
      )}

      ${listaHtml(
        'Dados clínicos relacionados',
        item.dados_clinicos_relacionados,
      )}

      ${listaHtml(
        'Informações pendentes',
        item.informacoes_pendentes,
        'pendencia',
      )}

      ${listaHtml(
        'Limitações específicas',
        item.limitacoes,
        'limitacao',
      )}
    </article>
  `).join('');
}


function montarCaracteristicas(
  relatorio: RespostaEstruturadaIA,
): string {
  const itens =
    relatorio.caracteristicas_visuais || [];

  if (!itens.length) {
    return '';
  }

  return (
    '<h3>Características visuais complementares</h3>' +
    itens.map(item => {
      const confianca =
        item.confianca_autodeclarada;

      return (
        '<div class="linha-complementar">' +

        '<strong>' +
          textoHtml(item.caracteristica) +
        '</strong>' +

        (item.status
          ? ' — ' + textoHtml(rotulo(item.status))
          : '') +

        '<p>' +
          textoHtml(item.descricao) +
        '</p>' +

        (confianca != null
          ? '<p class="legenda">Confiança: ' +
              textoHtml(rotulo(confianca)) +
            '</p>'
          : '') +

        (item.justificativa
          ? '<p class="legenda">Justificativa: ' +
              textoHtml(item.justificativa) +
            '</p>'
          : '') +

        '</div>'
      );
    }).join('')
  );
}


function montarTecidos(
  relatorio: RespostaEstruturadaIA,
): string {
  const avaliacao = relatorio.avaliacao_tecidos;

  if (!avaliacao) {
    return '<p>Caracterização indisponível.</p>';
  }

  const tecidos = avaliacao.tecidos || [];

  return `
    <div class="nota">
      As caracterizações abaixo são
      hipóteses visuais da IA.
      As proporções validadas são apresentadas
      separadamente, quando disponíveis.
    </div>

    ${campo('Estado', rotulo(avaliacao.status))}

    ${tecidos.map(item => `
      <article class="card">
        <h3>${textoHtml(rotulo(item.tipo))}</h3>

        <p>
          ${textoHtml(item.descricao_visual)}
        </p>

        ${campo(
          'Confiança autodeclarada',
          rotulo(item.confianca_autodeclarada),
        )}

        ${item.justificativa
          ? paragrafo(
              'Justificativa',
              item.justificativa,
            )
          : ''
        }
      </article>
    `).join('')}

    ${listaHtml(
      'Limitações da caracterização',
      avaliacao.limitacoes,
      'limitacao',
    )}
  `;
}

function montarPlano(
  relatorio: RespostaEstruturadaIA,
): string {
  const plano = relatorio.plano_cuidados_proposto;

  const sugestoes = plano?.sugestoes || [];

  return `
    <div class="nota">
      Sugestões automatizadas para análise
      profissional. Não constituem prescrição
      ou plano terapêutico definitivo.
    </div>

    ${sugestoes.length
      ? sugestoes.map(item => `
        <article class="card">
          <h3>${textoHtml(item.titulo)}</h3>

          <p>${textoHtml(item.justificativa)}</p>

          ${listaHtml(
            'Dados a confirmar',
            item.dados_a_confirmar,
            'pendencia',
          )}
        </article>
      `).join('')
      : '<p>Nenhuma sugestão registrada.</p>'
    }

    ${listaHtml(
      'Observações',
      plano?.observacoes,
    )}
  `;
}

function montarAlertas(
  registro: RelatorioPersistido,
): string {
  const alertas = registro.alertas_validacao || [];

  if (!alertas.length) {
    return `
      <p>
        Nenhum alerta técnico registrado.
        Isso não comprova precisão clínica.
      </p>
    `;
  }

  return alertas.map(alerta => `
    <article class="alerta">
      <strong>Alerta de validação técnica</strong>

      <p>${textoHtml(alerta.mensagem)}</p>

      <span class="legenda">
        Código: ${textoHtml(alerta.codigo)}
      </span>
    </article>
  `).join('');
}


function montarDocumento({
  analiseId,
  paciente,
  profissional,
  avaliacao,
  registro,
  imagens,
  revisao,
  marcacao,
}: DadosDocumento): string {

  // ETAPA_07B_PDF_COMPACTO

  const relatorio =
    registro.conteudo_editavel;

  const chave =
    registro.provedor.toLowerCase();

  const identidade = modelos[chave] || {
    ia: registro.provedor,
    provedor: registro.provedor,
  };

  const responsavelConfirmado =
    registro.profissional_responsavel_fk != null &&
    String(registro.profissional_responsavel_fk) ===
      String(profissional.id_enfermeiro);

  const nomeProfissional =
    responsavelConfirmado
      ? profissional.nome
      : 'Não confirmado';

  const coren =
    responsavelConfirmado
      ? profissional.registro_coren
      : 'Não confirmado';

  const instituicao =
    responsavelConfirmado
      ? profissional.instituicao_saude
      : 'Não confirmada';

  const dados =
    relatorio.dados_clinicos_organizados;

  const medidas =
    relatorio.medidas;

  const geometria =
    imagens.medidas_geometricas;

  const confianca =
    relatorio.confianca_avaliacao_percentual;

  const confiancaTexto =
    percentualValido(confianca)
      ? numero(confianca) + '%'
      : 'Não informada';

  // ========================================
  // FUNCOES AUXILIARES
  // ========================================

  function chaveTexto(valor: string) {
    return valor
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[.!?]+$/, '');
  }

  function unicos(
    ...grupos: (
      string[] | null | undefined
    )[]
  ): string[] {
    const vistos = new Set<string>();
    const resultado: string[] = [];

    for (const grupo of grupos) {
      if (!Array.isArray(grupo)) continue;

      for (const item of grupo) {
        if (typeof item !== 'string') continue;

        const texto = item.trim();
        const chave = chaveTexto(texto);

        if (!chave || vistos.has(chave)) {
          continue;
        }

        vistos.add(chave);
        resultado.push(texto);
      }
    }

    return resultado;
  }

  function grade(
    ...campos: string[]
  ): string {
    return (
      '<div class="grade">' +
        campos.join('') +
      '</div>'
    );
  }

  function bloco(
    titulo: string,
    conteudo: string,
  ): string {
    if (!conteudo.trim()) return '';

    return (
      '<div class="bloco">' +
        '<h3>' + textoHtml(titulo) + '</h3>' +
        conteudo +
      '</div>'
    );
  }

  // ========================================
  // 1. IDENTIFICACAO E DADOS CLINICOS
  // ========================================

  const identificacao = grade(
    campo(
      'Paciente',
      paciente.nome_completo,
    ),

    campo(
      'Data de nascimento',
      formatarData(
        paciente.data_nascimento,
      ),
    ),

    campo(
      'Data da avaliação',
      formatarData(
        avaliacao.data_analise,
      ),
    ),

    campo(
      'Diagnóstico de base registrado',
      paciente.diagnostico,
    ),

    campo(
      'Enfermeiro responsável',
      nomeProfissional,
    ),

    campo(
      'Registro profissional',
      coren,
    ),

    campo(
      'Instituição vinculada',
      instituicao,
    ),
  );

  const comprimento = medida(
    medidas?.comprimento_informado_cm ??
      dados?.comprimento,
    ' cm',
  );

  const largura = medida(
    medidas?.largura_informada_cm ??
      dados?.largura,
    ' cm',
  );

  const odor =
    dados?.odor === true
      ? 'Presente'
      : dados?.odor === false
        ? 'Ausente'
        : 'Não avaliado';

  const camposExibidos = new Set([
    'localizacao',
    'comprimento',
    'largura',
    'tipo_exsudato',
    'odor',
    'nivel_dor',
    'queixa_principal',
    'observacoes',
  ]);

  const outrosCamposNaoInformados =
    (dados?.dados_nao_informados || [])
      .filter(campo => !camposExibidos.has(campo))
      .map(rotulo);

  const dadosClinicos =
    grade(
      campo(
        'Localização anatômica',
        dados?.localizacao ??
          paciente.local_lesao,
      ),

      campo(
        'Dimensões informadas',
        comprimento + ' × ' + largura,
      ),

      campo(
        'Tipo de exsudato',
        dados?.tipo_exsudato,
      ),

      campo(
        'Odor informado',
        odor,
      ),

      campo(
        'Nível de dor',
        medida(dados?.nivel_dor, '/10'),
      ),
    ) +

    paragrafo(
      'Queixa principal',
      dados?.queixa_principal,
    ) +

    (
      dados?.observacoes
        ? paragrafo(
            'Observações clínicas',
            dados.observacoes,
          )
        : ''
    ) +

    listaHtml(
      'Outros campos não informados',
      outrosCamposNaoInformados,
    );

  // ========================================
  // 2. IA E REGISTRO FOTOGRAFICO
  // ========================================

  const imagemOriginal =
    urlDaImagem(
      imagens.imagem_original_url,
    );

  const imagemRevisada =
    urlDaImagem(
      revisao?.imagem_url,
    );

  const imagemProposta =
    marcacao?.status === 'pronta'
      ? urlDaImagem(marcacao.url)
      : null;

  const imagemMarcada =
    imagemRevisada || imagemProposta;

  const tituloMarcacao =
    imagemRevisada
      ? 'Imagem revisada e aprovada'
      : imagemProposta
        ? 'Proposta de marcação da IA'
        : 'Imagem com marcações';

  const legendaMarcacao =
    imagemRevisada
      ? 'Origem: ' +
        nomeModelo(
          revisao?.provedor_base || '',
        ) +
        ' | Revisão nº ' +
        String(
          revisao?.versao ?? 'Não informada',
        )
      : imagemProposta
        ? 'Proposta de ' +
          identidade.ia +
          '. Não validada pelo profissional.'
        : 'Nenhuma marcação compatível disponível.';

  const analiseIA =
    '<div class="confianca">' +

      '<div class="confianca-topo">' +

        '<div>' +
          '<h3>' +
            textoHtml(identidade.ia) +
          '</h3>' +

          '<span class="legenda">' +
            'Provedor: ' +
            textoHtml(identidade.provedor) +
          '</span>' +
        '</div>' +

        '<div class="confianca-valor">' +
          '<span class="rotulo">' +
            'Confiança autodeclarada' +
          '</span>' +

          '<strong class="percentual">' +
            textoHtml(confiancaTexto) +
          '</strong>' +
        '</div>' +

      '</div>' +

      (
        percentualValido(confianca)
          ? '<div class="barra">' +
              '<div class="preenchimento" ' +
                'style="width:' + confianca + '%">' +
              '</div>' +
            '</div>'
          : ''
      ) +

      '<p class="legenda">' +
        'Estimativa subjetiva da IA. ' +
        'Não representa acurácia clínica comprovada.' +
      '</p>' +

    '</div>' +

    (
      relatorio.justificativa_confianca_avaliacao
        ? paragrafo(
            'Justificativa da confiança',
            relatorio.justificativa_confianca_avaliacao,
          )
        : ''
    );

  const registroFotografico =
    '<div class="grade-fotografias">' +

      fotografia(
        'Fotografia original',
        imagemOriginal,
        'Registro original preservado.',
      ) +

      fotografia(
        tituloMarcacao,
        imagemMarcada,
        legendaMarcacao,
      ) +

    '</div>' +

    montarProporcoes(revisao);

  // ========================================
  // 3. DESCRICAO E AVALIACAO TIMES
  // ========================================

  const descricao =
    bloco(
      'Descrição do relatório aprovado',
      '<p>' +
        textoHtml(
          relatorio.conteudo_descricao,
        ) +
      '</p>',
    ) +

    bloco(
      'Qualidade da fotografia',
      '<p><strong>Estado: </strong>' +
        textoHtml(
          rotulo(
            relatorio.qualidade_imagem?.status,
          ),
        ) +
      '</p>' +

      listaHtml(
        'Observações',
        relatorio.qualidade_imagem?.observacoes,
      ),
    );

  const times =
    montarTimes(relatorio);

  // ========================================
  // 4. RESULTADOS COMPLEMENTARES
  // ========================================

  const areaReal =
    geometria?.area_real_segmentada_cm2;

  const metodoMedicao =
    geometria?.observacao ??
      medidas?.metodo_medicao;

  const observacoesMedidas = unicos(
    metodoMedicao
      ? [metodoMedicao]
      : [],

    medidas?.observacoes,
  );

  const medidasHtml =
    grade(
      campo(
        'Retângulo delimitador',
        medida(
          geometria?.area_retangulo_delimitador_cm2 ??
            medidas?.area_retangulo_delimitador_cm2,
          ' cm²',
        ),
      ),

      campo(
        'Aproximação elíptica',
        medida(
          geometria?.area_elipse_aproximada_cm2 ??
            medidas?.area_elipse_aproximada_cm2,
          ' cm²',
        ),
      ),

      campo(
        'Área real segmentada',
        areaReal == null
          ? 'Indisponível'
          : medida(areaReal, ' cm²'),
      ),
    ) +

    (
      observacoesMedidas.length
        ? listaHtml(
            'Método e limitações da medição',
            observacoesMedidas,
          )
        : '<p class="legenda">' +
            'Aproximações geométricas não equivalem ' +
            'à área real da lesão.' +
          '</p>'
    );

  const complementares =
    '<div class="complementares">' +

      montarCaracteristicas(relatorio) +

      bloco(
        'Caracterização visual dos tecidos',
        montarTecidos(relatorio),
      ) +

      bloco(
        'Estimativas geométricas',
        medidasHtml,
      ) +

    '</div>';

  // ========================================
  // 5. LIMITACOES E PONTOS DE ATENCAO
  // ========================================

  const limitacoes = unicos(
    relatorio.limitacoes_confianca_avaliacao,
    relatorio.qualidade_imagem?.limitacoes,
    relatorio.limitacoes_declaradas,
  );

  const alertas =
    registro.alertas_validacao || [];

  const mensagensAlertas = new Set(
    alertas
      .map(alerta => alerta.mensagem)
      .filter(
        (mensagem): mensagem is string =>
          typeof mensagem === 'string',
      )
      .map(chaveTexto),
  );

  // Remove apenas a duplicacao exata de
  // alertas ja exibidos na secao tecnica.

  const pontosAtencao = unicos(
    relatorio.pontos_para_revisao_profissional,
  ).filter(item => {
    const semPrefixo = item.replace(
      /^\[Validação\s*-\s*[^\]]+\]\s*/i,
      '',
    );

    return !mensagensAlertas.has(
      chaveTexto(semPrefixo),
    );
  });

  const plano =
    relatorio.plano_cuidados_proposto;

  const possuiSugestoes =
    Boolean(
      plano?.sugestoes?.length ||
      plano?.observacoes?.length
    );

  const revisaoProfissional =
    listaHtml(
      'Pontos de atenção para revisão',
      pontosAtencao,
      'pendencia',
    ) +

    listaHtml(
      'Limitações da fotografia e da análise',
      limitacoes,
      'limitacao',
    ) +

    listaHtml(
      'Limitações das propostas de marcação da IA',
      unicos(
        relatorio.marcacoes_imagem?.limitacoes,
      ),
      'limitacao',
    ) +

    montarAlertas(registro) +

    (
      possuiSugestoes
        ? bloco(
            'Sugestões automatizadas registradas',
            montarPlano(relatorio),
          )
        : ''
    );

  // ========================================
  // 6. VALIDACAO PROFISSIONAL
  // ========================================

  const validacao =
    '<div class="validacao-final">' +

      '<div class="status-aprovado">' +
        'Relatório aprovado no sistema' +
      '</div>' +

      grade(
        campo(
          'Data de aprovação',
          formatarData(
            registro.data_aprovacao,
          ),
        ),

        campo(
          'Revisão de imagem',
          imagemRevisada
            ? 'Aprovada — versão ' +
              String(
                revisao?.versao ??
                'Não informada',
              )
            : 'Sem imagem aprovada compatível',
        ),

        campo(
          'Data de exportação',
          new Date().toLocaleString('pt-BR'),
        ),

        campo(
          'Identificador do responsável',
          registro.profissional_responsavel_fk,
        ),
      ) +

      '<p class="legenda">' +
        'A aprovação do relatório e a aprovação ' +
        'das marcações são independentes. ' +
        'Os dados profissionais exibidos correspondem ' +
        'ao perfil disponível na exportação.' +
      '</p>' +

      '<div class="assinatura">' +

        '<div class="linha-assinatura"></div>' +

        '<strong>' +
          textoHtml(nomeProfissional) +
        '</strong>' +

        '<p>' +
          textoHtml(coren) +
        '</p>' +

        '<span class="legenda">' +
          'Espaço para assinatura profissional. ' +
          'Não constitui assinatura digital certificada.' +
        '</span>' +

      '</div>' +

      '<p class="referencia">' +
        'Referência do relatório: ' +
        textoHtml(registro.id_relatorio) +
      '</p>' +

    '</div>';

  // ========================================
  // ESTILOS COMPACTOS PARA IMPRESSAO A4
  // ========================================

  const css = [

    '@page {',
    '  size: A4 portrait;',
    '  margin: 12mm;',
    '}',

    '* {',
    '  box-sizing: border-box;',
    '}',

    'html {',
    '  -webkit-print-color-adjust: exact;',
    '  print-color-adjust: exact;',
    '}',

    'body {',
    '  margin: 0;',
    '  font-family: Arial, Helvetica, sans-serif;',
    '  font-size: 10pt;',
    '  line-height: 1.32;',
    '  color: #263b4c;',
    '  background: #ffffff;',
    '  overflow-wrap: anywhere;',
    '}',

    'header {',
    '  background: #005088;',
    '  color: #ffffff;',
    '  padding: 14px 16px;',
    '  border-radius: 8px;',
    '  margin-bottom: 8px;',
    '  break-inside: avoid;',
    '}',

    '.marca {',
    '  font-size: 13pt;',
    '  font-weight: bold;',
    '  margin-bottom: 4px;',
    '}',

    'h1 {',
    '  font-size: 17pt;',
    '  line-height: 1.2;',
    '  margin: 0 0 5px;',
    '}',

    '.subtitulo-header {',
    '  color: #e4eff6;',
    '  font-size: 8.5pt;',
    '}',

    '.resumo {',
    '  display: flex;',
    '  justify-content: space-between;',
    '  align-items: center;',
    '  gap: 8px;',
    '  padding: 8px 12px;',
    '  border: 1px solid #dbe4ec;',
    '  border-radius: 6px;',
    '  background: #f0f5f9;',
    '  break-inside: avoid;',
    '}',

    '.resumo strong {',
    '  color: #005088;',
    '  font-size: 11pt;',
    '}',

    'section {',
    '  margin-top: 12px;',
    '}',

    'h2 {',
    '  color: #005088;',
    '  font-size: 12pt;',
    '  margin: 0 0 7px;',
    '  padding-bottom: 4px;',
    '  border-bottom: 1px solid #dbe4ec;',
    '  break-after: avoid;',
    '  page-break-after: avoid;',
    '}',

    '.numero-secao {',
    '  display: inline-block;',
    '  background: #e4eff6;',
    '  color: #005088;',
    '  font-size: 9pt;',
    '  padding: 3px 6px;',
    '  border-radius: 4px;',
    '  margin-right: 5px;',
    '}',

    'h3 {',
    '  font-size: 10.5pt;',
    '  color: #163047;',
    '  margin: 4px 0;',
    '  break-after: avoid;',
    '  page-break-after: avoid;',
    '}',

    'h4 {',
    '  font-size: 9.5pt;',
    '  margin: 2px 0;',
    '  break-after: avoid;',
    '  page-break-after: avoid;',
    '}',

    'p {',
    '  margin: 3px 0 5px;',
    '  white-space: normal;',
    '  orphans: 2;',
    '  widows: 2;',
    '}',

    'ul {',
    '  margin: 2px 0 3px;',
    '  padding-left: 15px;',
    '}',

    'li {',
    '  margin-bottom: 1px;',
    '  orphans: 2;',
    '  widows: 2;',
    '}',

    '.grade {',
    '  display: grid;',
    '  grid-template-columns: repeat(2, minmax(0, 1fr));',
    '  gap: 2px 12px;',
    '  margin-bottom: 5px;',
    '}',

    '.campo {',
    '  padding: 3px 0;',
    '  border-bottom: 1px solid #e2e8f0;',
    '  break-inside: avoid;',
    '}',

    '.rotulo {',
    '  display: block;',
    '  color: #64748b;',
    '  font-size: 8.5pt;',
    '  margin-bottom: 1px;',
    '}',

    '.valor {',
    '  color: #163047;',
    '  font-size: 10pt;',
    '  white-space: normal;',
    '}',

    '.paragrafo {',
    '  margin: 5px 0;',
    '}',

    '.paragrafo strong {',
    '  color: #163047;',
    '}',

    '.bloco {',
    '  margin: 7px 0;',
    '}',

    '.card {',
    '  border: 1px solid #dbe4ec;',
    '  border-radius: 6px;',
    '  padding: 7px 9px;',
    '  margin: 5px 0;',
    '  background: #ffffff;',
    '}',

    '.confianca {',
    '  padding: 9px 12px;',
    '  background: #f0f5f9;',
    '  border: 1px solid #dbe4ec;',
    '  border-radius: 6px;',
    '  margin: 4px 0 6px;',
    '  break-inside: avoid;',
    '}',

    '.confianca-topo {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 10px;',
    '  margin-bottom: 5px;',
    '}',

    '.confianca-valor {',
    '  text-align: right;',
    '}',

    '.percentual {',
    '  color: #005088;',
    '  font-size: 19pt;',
    '  line-height: 1.1;',
    '}',

    '.barra {',
    '  height: 5px;',
    '  border-radius: 4px;',
    '  background: #e2e8f0;',
    '  overflow: hidden;',
    '}',

    '.preenchimento {',
    '  height: 100%;',
    '  border-radius: 4px;',
    '  background: #005088;',
    '}',

    '.grade-fotografias {',
    '  display: grid;',
    '  grid-template-columns: repeat(2, minmax(0, 1fr));',
    '  gap: 8px;',
    '  margin-top: 6px;',
    '  break-inside: avoid;',
    '  page-break-inside: avoid;',
    '}',

    '.fotografia {',
    '  border: 1px solid #dbe4ec;',
    '  border-radius: 6px;',
    '  padding: 5px;',
    '  margin: 0;',
    '  min-width: 0;',
    '  break-inside: avoid;',
    '}',

    '.fotografia img {',
    '  display: block;',
    '  width: 100%;',
    '  height: 58mm;',
    '  object-fit: contain;',
    '  border-radius: 4px;',
    '  background: #f1f5f9;',
    '}',

    '.imagem-indisponivel {',
    '  min-height: 58mm;',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  font-size: 9pt;',
    '  background: #f1f5f9;',
    '  color: #64748b;',
    '}',

    'figcaption, .legenda {',
    '  color: #64748b;',
    '  font-size: 8.5pt;',
    '  line-height: 1.3;',
    '  margin-top: 3px;',
    '}',

    'table {',
    '  width: 100%;',
    '  border-collapse: collapse;',
    '  font-size: 9.5pt;',
    '  margin: 4px 0;',
    '  break-inside: avoid;',
    '}',

    'thead {',
    '  display: table-header-group;',
    '}',

    'th {',
    '  color: #005088;',
    '  background: #e4eff6;',
    '  text-align: left;',
    '}',

    'td, th {',
    '  padding: 4px 6px;',
    '  border-bottom: 1px solid #dbe4ec;',
    '}',

    'tr {',
    '  break-inside: avoid;',
    '}',

    '.coluna-barra {',
    '  width: 38%;',
    '}',

    '.amostra {',
    '  display: inline-block;',
    '  width: 8px;',
    '  height: 8px;',
    '  border-radius: 2px;',
    '  margin-right: 5px;',
    '}',

    '.times {',
    '  break-inside: avoid;',
    '  page-break-inside: avoid;',
    '}',

    '.times-cabecalho {',
    '  display: flex;',
    '  gap: 8px;',
    '  align-items: center;',
    '  padding-bottom: 4px;',
    '  margin-bottom: 4px;',
    '  border-bottom: 1px solid #e2e8f0;',
    '  break-after: avoid;',
    '}',

    '.times-cabecalho h3 {',
    '  margin: 0;',
    '}',

    '.letra-times {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  width: 28px;',
    '  height: 28px;',
    '  border-radius: 5px;',
    '  background: #005088;',
    '  color: #ffffff;',
    '  font-size: 13pt;',
    '  font-weight: bold;',
    '}',

    '.estado {',
    '  color: #005088;',
    '  font-size: 8.5pt;',
    '  font-weight: bold;',
    '}',

    '.grupo {',
    '  margin-top: 4px;',
    '}',

    '.pendencia {',
    '  background: #f0f5f9;',
    '  border-left: 2px solid #005088;',
    '  padding: 5px 7px;',
    '  border-radius: 4px;',
    '}',

    '.limitacao {',
    '  background: #fffbeb;',
    '  border-left: 2px solid #d97706;',
    '  padding: 5px 7px;',
    '  border-radius: 4px;',
    '}',

    '.limitacao h4 {',
    '  color: #92400e;',
    '}',

    '.nota {',
    '  color: #475569;',
    '  font-size: 9pt;',
    '  padding: 5px 7px;',
    '  background: #f0f5f9;',
    '  border-left: 2px solid #005088;',
    '  border-radius: 4px;',
    '  margin: 4px 0;',
    '}',

    '.linha-complementar {',
    '  padding: 4px 0;',
    '  border-bottom: 1px solid #e2e8f0;',
    '}',

    '.linha-complementar strong {',
    '  color: #163047;',
    '  text-transform: capitalize;',
    '}',

    '.alerta {',
    '  background: #fffbeb;',
    '  color: #78350f;',
    '  border: 1px solid #f0d89c;',
    '  border-radius: 5px;',
    '  padding: 7px 9px;',
    '  margin: 5px 0;',
    '  break-inside: avoid;',
    '}',

    '.status-aprovado {',
    '  color: #166534;',
    '  background: #f0fdf4;',
    '  border: 1px solid #bbf7d0;',
    '  border-radius: 5px;',
    '  font-weight: bold;',
    '  padding: 7px;',
    '  margin-bottom: 5px;',
    '}',

    '.assinatura {',
    '  text-align: center;',
    '  margin: 17px 0 8px;',
    '  padding: 5px;',
    '  break-inside: avoid;',
    '  page-break-inside: avoid;',
    '}',

    '.linha-assinatura {',
    '  width: 65%;',
    '  margin: 14px auto 5px;',
    '  border-top: 1px solid #64748b;',
    '}',

    '.referencia {',
    '  font-size: 7.5pt;',
    '  color: #64748b;',
    '  text-align: center;',
    '}',

    'footer {',
    '  margin-top: 8px;',
    '  padding-top: 6px;',
    '  border-top: 1px solid #005088;',
    '  color: #64748b;',
    '  font-size: 8pt;',
    '  text-align: center;',
    '}',

  ].join('\n');

  // ========================================
  // DOCUMENTO FINAL
  // ========================================

  return [
    '<!doctype html>',
    '<html lang="pt-BR">',
    '<head>',

    '<meta charset="utf-8">',

    '<meta name="referrer" ' +
      'content="no-referrer">',

    '<title>Avalia &amp; Trata — Avaliação ' +
      textoHtml(analiseId) +
    '</title>',

    '<style>' + css + '</style>',

    '</head>',
    '<body>',

    '<header>',

      '<div class="marca">' +
        'Avalia &amp; Trata' +
      '</div>',

      '<h1>' +
        'Relatório de avaliação de lesão cutânea' +
      '</h1>',

      '<div class="subtitulo-header">' +
        'Apoio à avaliação profissional e ao ' +
        'acompanhamento clínico. Documento confidencial.' +
      '</div>',

    '</header>',

    '<div class="resumo">',

      '<strong>Avaliação nº ' +
        textoHtml(analiseId) +
      '</strong>',

      '<strong>Prontuário nº ' +
        textoHtml(paciente.id_paciente) +
      '</strong>',

      '<strong style="color:#166534">' +
        'Aprovado' +
      '</strong>',

    '</div>',

    secao(
      '01',
      'Identificação e informações clínicas',
      identificacao +
        bloco(
          'Dados da avaliação',
          dadosClinicos,
        ),
    ),

    secao(
      '02',
      'Análise por IA e registro fotográfico',
      analiseIA + registroFotografico,
    ),

    secao(
      '03',
      'Descrição e avaliação T.I.M.E.S.',
      descricao + times,
    ),

    secao(
      '04',
      'Resultados complementares',
      complementares,
    ),

    secao(
      '05',
      'Limitações e revisão profissional',
      revisaoProfissional,
    ),

    secao(
      '06',
      'Validação profissional',
      validacao,
    ),

    '<footer>',

      '<strong>Avalia &amp; Trata</strong>',

      '<p>' +
        'Avaliação nº ' +
        textoHtml(analiseId) +
        ' • Prontuário nº ' +
        textoHtml(paciente.id_paciente) +
      '</p>',

      '<p>' +
        'Documento confidencial destinado a ' +
        'profissionais autorizados. ' +
        'Não substitui a avaliação clínica presencial.' +
      '</p>',

    '</footer>',

    '</body>',
    '</html>',

  ].join('\n');
}


function aguardarImagem(
  imagem: HTMLImageElement,
): Promise<boolean> {
  return new Promise(resolve => {
    let finalizado = false;

    const concluir = (sucesso: boolean) => {
      if (finalizado) return;

      finalizado = true;

      window.clearTimeout(limite);

      imagem.removeEventListener('load', carregou);
      imagem.removeEventListener('error', falhou);

      resolve(sucesso);
    };

    function carregou() {
      concluir(imagem.naturalWidth > 0);
    }

    function falhou() {
      concluir(false);
    }

    const limite = window.setTimeout(
      () => concluir(false),
      20000,
    );

    imagem.addEventListener('load', carregou);
    imagem.addEventListener('error', falhou);

    if (imagem.complete) {
      concluir(imagem.naturalWidth > 0);
    }
  });
}

let impressaoEmAndamento = false;

async function imprimirRelatorio(
  html: string,
): Promise<void> {
  if (Platform.OS !== 'web') {
    throw new Error(
      'A exportação está disponível na versão web.',
    );
  }

  if (impressaoEmAndamento) {
    throw new Error(
      'Já existe um documento sendo preparado.',
    );
  }

  impressaoEmAndamento = true;

  const quadro = document.createElement('iframe');

  quadro.title = 'Relatório Avalia & Trata';

  quadro.style.cssText =
    'position:fixed;' +
    'left:-10000px;' +
    'top:0;' +
    'width:794px;' +
    'height:1123px;' +
    'border:0;';

  document.body.appendChild(quadro);

  const limpar = () => {
    quadro.remove();
    impressaoEmAndamento = false;
  };

  try {
    const janela = quadro.contentWindow;
    const pagina = quadro.contentDocument;

    if (!janela || !pagina) {
      throw new Error(
        'Não foi possível preparar o documento.',
      );
    }

    pagina.open();
    pagina.write(html);
    pagina.close();

    const imagens = Array.from(
      pagina.querySelectorAll('img'),
    );

    const carregadas = await Promise.all(
      imagens.map(aguardarImagem),
    );

    if (carregadas.some(resultado => !resultado)) {
      throw new Error(
        'Uma fotografia não carregou. ' +
        'Tente gerar o PDF novamente.',
      );
    }

    await pagina.fonts.ready;

    janela.addEventListener(
      'afterprint',
      limpar,
      { once: true },
    );

    janela.focus();
    janela.print();

  } catch (erro) {
    limpar();
    throw erro;
  }
}

export async function gerarRelatorioPdf(
  props: Props,
): Promise<void> {
  if (Platform.OS !== 'web') {
    throw new Error(
      'A exportação está disponível na versão web.',
    );
  }

  const pacienteId = String(props.pacienteId);
  const analiseId = String(props.analiseId);
  const provedor = props.provedor.trim().toLowerCase();

  if (
    !/^\d+$/.test(pacienteId) ||
    !/^\d+$/.test(analiseId) ||
    !['openai', 'gemini', 'kimi'].includes(provedor)
  ) {
    throw new Error(
      'Identificação da avaliação inválida.',
    );
  }

  const pacienteUrl = '/pacientes/' + pacienteId;

  const avaliacoesUrl =
    pacienteUrl + '/analises';

  const caminho =
    avaliacoesUrl + '/' + analiseId;

  const relatorioUrl =
    '/analises/' +
    analiseId +
    '/relatorios/' +
    provedor;

  const opcoes: RequestInit = {
    cache: 'no-store',
  };

  const [
    paciente,
    profissional,
    avaliacoes,
    respostaRelatorio,
    imagens,
    editor,
    respostaMarcacoes,
  ] = await Promise.all([
    apiJson<Paciente>(
      pacienteUrl,
      opcoes,
    ),

    apiJson<PerfilProfissional>(
      '/auth/me',
      opcoes,
    ),

    apiJson<AnaliseResumo[]>(
      avaliacoesUrl,
      opcoes,
    ),

    apiJson<{ relatorio: RelatorioPersistido }>(
      relatorioUrl,
      opcoes,
    ),

    apiJson<ImagensAvaliacao>(
      caminho + '/imagens',
      opcoes,
    ),

    apiJson<DadosEditor>(
      caminho + '/marcacoes/editor',
      opcoes,
    ),

    apiJson<RespostaMarcacoes>(
      caminho + '/marcacoes',
      opcoes,
    ),
  ]);

  const registro = respostaRelatorio.relatorio;

  if (
    !registro ||
    registro.status !== 'aprovado' ||
    !registro.data_aprovacao
  ) {
    throw new Error(
      'Somente relatórios aprovados podem ser exportados.',
    );
  }

  if (
    String(registro.id_analise_fk) !== analiseId ||
    registro.provedor.toLowerCase() !== provedor
  ) {
    throw new Error(
      'O relatório não corresponde à avaliação selecionada.',
    );
  }

  const avaliacao = avaliacoes.find(
    item =>
      String(item.id_analise) === analiseId &&
      String(item.id_paciente_fk) === pacienteId,
  );

  if (!avaliacao) {
    throw new Error(
      'A avaliação não foi localizada no prontuário.',
    );
  }

  if (!urlDaImagem(imagens.imagem_original_url)) {
    throw new Error(
      'A fotografia original está indisponível.',
    );
  }

  const revisao = editor.revisao;

  const revisaoCompativel =
    revisao?.status === 'aprovado' &&
    (
      revisao.provedor_base === provedor ||
      revisao.provedor_base === 'manual'
    );

  if (
    revisaoCompativel &&
    !urlDaImagem(revisao?.imagem_url)
  ) {
    throw new Error(
      'A imagem aprovada está indisponível. ' +
      'Atualize o acesso às fotografias.',
    );
  }

  const imagemAprovada =
    revisaoCompativel ? revisao : null;

  const marcacao = imagemAprovada
    ? undefined
    : respostaMarcacoes.marcacoes_por_ia?.[provedor];

  const html = montarDocumento({
    analiseId,
    paciente,
    profissional,
    avaliacao,
    registro,
    imagens,
    revisao: imagemAprovada,
    marcacao,
  });

  await imprimirRelatorio(html);
}

export default function BotaoRelatorioPdf(
  props: Props,
) {
  const [gerando, setGerando] = useState(false);

  const emAndamento = useRef(false);

  if (Platform.OS !== 'web') return null;

  async function gerar() {
    if (emAndamento.current) return;

    emAndamento.current = true;
    setGerando(true);

    try {
      await gerarRelatorioPdf(props);

    } catch (erro) {
      Aviso.alert(
        'Falha ao preparar o PDF',
        erro instanceof Error
          ? erro.message
          : 'Não foi possível gerar o relatório.',
      );

    } finally {
      emAndamento.current = false;
      setGerando(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>
        Exportar relatório
      </Text>

      <Text style={styles.descricao}>
        Gere o documento completo da avaliação,
        incluindo os registros disponíveis
        e as informações de aprovação.
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{
          disabled: gerando,
          busy: gerando,
        }}
        onPress={() => void gerar()}
        disabled={gerando}
        style={[
          styles.botao,
          gerando && styles.desabilitado,
        ]}
      >
        {gerando ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <IconeInterface
            nome="arquivo"
            tamanho={21}
            cor="#ffffff"
          />
        )}

        <Text style={styles.textoBotao}>
          {gerando
            ? 'Preparando relatório...'
            : 'Gerar relatório PDF'}
        </Text>
      </Pressable>

      <Text style={styles.legenda}>
        Formato A4 • Documento confidencial
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: '#dbe4ec',
    backgroundColor: '#f5f9fc',
    borderRadius: 12,
    padding: 18,
    marginVertical: 12,
    gap: 10,
  },

  titulo: {
    fontSize: 16,
    fontWeight: '700',
    color: COR_PRINCIPAL,
  },

  descricao: {
    fontSize: 13,
    lineHeight: 20,
    color: '#475569',
  },

  botao: {
    backgroundColor: COR_PRINCIPAL,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
    minHeight: 48,
    gap: 9,
  },

  textoBotao: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },

  desabilitado: {
    opacity: 0.6,
  },

  legenda: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
  },
});
