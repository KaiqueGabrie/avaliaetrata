
const fs = require('node:fs');
const path = require('node:path');

const arquivo = path.join(
  __dirname,
  'src',
  'components',
  'botao-relatorio-pdf.tsx'
);

function substituirSecao(
  codigo,
  inicio,
  fim,
  novo
) {
  const a = codigo.indexOf(inicio);

  const b = codigo.indexOf(
    fim,
    a + inicio.length
  );

  if (a === -1 || b === -1) {
    throw new Error(
      'Secao nao localizada: ' + inicio
    );
  }

  return (
    codigo.slice(0, a) +
    novo +
    '\n\n' +
    codigo.slice(b)
  );
}

// ==========================================
// CARACTERISTICAS VISUAIS COMPACTAS
// ==========================================

const caracteristicas = String.raw`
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

        (confianca != null && confianca !== ''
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
`;

// ==========================================
// MONTAGEM DO DOCUMENTO COMPACTO
// ==========================================

const documento = String.raw`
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
`;

// ==========================================
// APLICACAO DA ATUALIZACAO
// ==========================================

try {
  const original =
    fs.readFileSync(arquivo, 'utf8');

  if (
    original.includes(
      'ETAPA_07B_PDF_COMPACTO'
    )
  ) {
    console.log(
      'A etapa 07B ja foi aplicada.'
    );

    process.exit(0);
  }

  let codigo = original.replace(
    /\r\n/g,
    '\n'
  );

  codigo = substituirSecao(
    codigo,

    'function montarCaracteristicas(',

    'function montarTecidos(',

    caracteristicas
  );

  codigo = substituirSecao(
    codigo,

    'function montarDocumento({',

    'function aguardarImagem(',

    documento
  );

  // Confere se as funcoes de exportacao
  // continuam presentes.

  const obrigatorios = [
    'function aguardarImagem(',
    'async function imprimirRelatorio(',
    'export async function gerarRelatorioPdf(',
    'export default function BotaoRelatorioPdf(',
    'const revisaoCompativel',
    'ETAPA_07B_PDF_COMPACTO',
  ];

  for (const trecho of obrigatorios) {
    if (!codigo.includes(trecho)) {
      throw new Error(
        'Integracao nao confirmada: ' + trecho
      );
    }
  }

  fs.writeFileSync(
    arquivo,
    codigo,
    'utf8'
  );

  console.log(
    'Atualizado: src/components/botao-relatorio-pdf.tsx'
  );

  console.log(
    'Layout compacto aplicado.'
  );

  console.log(
    'Logica de exportacao preservada.'
  );

  console.log(
    'Etapa 07B integrada com sucesso.'
  );

} catch (erro) {
  console.error(
    'Erro:', erro.message
  );

  process.exitCode = 1;
}
