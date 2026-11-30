
# Avalia & Trata

Sistema de apoio à avaliação e ao acompanhamento de lesões cutâneas utilizando inteligência artificial multimodal e revisão profissional.

## Sobre o projeto

O Avalia & Trata foi desenvolvido como Trabalho de Conclusão de Curso (TCC) de Análise e Desenvolvimento de Sistemas.

O sistema tem como objetivo auxiliar profissionais de enfermagem no registro, na organização e na avaliação de informações clínicas relacionadas ao acompanhamento de lesões cutâneas.

A aplicação integra modelos de inteligência artificial multimodal para analisar fotografias e informações clínicas, permitindo que o profissional revise, corrija e aprove os resultados apresentados.

O sistema possui caráter auxiliar e não substitui a avaliação clínica presencial, o diagnóstico ou o julgamento profissional.

## Funcionalidades

- Autenticação de profissionais.
- Cadastro de enfermeiros mediante código de convite.
- Gerenciamento de pacientes e prontuários.
- Registro de anamnese.
- Gerenciamento de termos de consentimento.
- Arquivamento e restauração de pacientes.
- Registro de avaliações clínicas.
- Captura e envio de fotografias.
- Análise multimodal por inteligência artificial.
- Comparação entre diferentes modelos de IA.
- Avaliação estruturada conforme o instrumento T.I.M.E.S.
- Apresentação da confiança autodeclarada pelas IAs.
- Propostas de identificação visual de tecidos.
- Estimativas geométricas.
- Editor de marcações e segmentação profissional.
- Revisão e aprovação de relatórios.
- Histórico de avaliações.
- Registro de auditoria.
- Exportação de relatórios em PDF pela versão web.

## Tecnologias utilizadas

### Frontend

- React Native
- Expo
- Expo Router
- React Native Web
- TypeScript

### Backend

- Python
- FastAPI
- SQLAlchemy
- PyMySQL
- Pydantic
- OpenCV
- NumPy
- Pillow

### Inteligência artificial

- OpenAI
- Google Gemini
- Kimi — Moonshot AI

### Banco de dados e armazenamento

- TiDB Cloud Starter
- Compatibilidade com MySQL
- Supabase Storage

### Infraestrutura

- Vercel — hospedagem do frontend web.
- Render — hospedagem do backend.
- TiDB Cloud — persistência dos dados relacionais.
- Supabase — armazenamento privado de arquivos.
- GitHub — versionamento do código-fonte.

## Arquitetura do sistema

```mermaid
flowchart TD
    A[Profissional de enfermagem] --> B[Frontend React Native / Expo]
    B --> C[API FastAPI]

    C --> D[(TiDB Cloud)]
    C --> E[Supabase Storage]

    C --> F[OpenAI]
    C --> G[Google Gemini]
    C --> H[Kimi]

    F --> I[Normalizacao e validacao]
    G --> I
    H --> I

    I --> J[Comparacao dos resultados]
    J --> K[Revisao profissional]
    K --> L[Aprovacao do relatorio]
    L --> M[Exportacao em PDF]
```

## Banco de dados

O banco utiliza uma estrutura relacional compatível com MySQL.

A estrutura atual possui 12 tabelas:

| Tabela | Finalidade |
|---|---|
| instituicao_saude | Instituições de saúde |
| enfermeiro | Profissionais cadastrados |
| enfermeiro_instituicao | Vínculos institucionais |
| paciente | Cadastro e prontuário |
| anamnese | Histórico clínico |
| analise | Avaliações clínicas |
| imagem | Referências às fotografias |
| relatorio_ia | Relatórios das inteligências artificiais |
| historico_edicao | Histórico de alterações |
| log_auditoria | Registro de operações |
| comparacoes_multimodais | Comparações entre modelos |
| termo_consentimento | Metadados dos termos de consentimento |

O script de criação das tabelas encontra-se em:

`backend/sql/tables.sql`

Inicialmente, o banco foi hospedado na Aiven. Posteriormente, foi migrado para o TiDB Cloud, mantendo a estrutura relacional e a compatibilidade com o backend.

Em instalações TiDB, devem ser verificadas a habilitação das chaves estrangeiras e a aplicação das restrições CHECK.

## Fluxo de avaliação

1. O profissional seleciona ou cadastra um paciente.
2. Registra as informações clínicas da avaliação.
3. Adiciona uma fotografia autorizada.
4. O backend organiza os dados destinados às análises.
5. Os modelos multimodais produzem respostas independentes.
6. As respostas são normalizadas e verificadas pelo sistema.
7. Os resultados são apresentados para comparação.
8. O profissional revisa as informações e as marcações.
9. O relatório pode ser aprovado.
10. Os registros são armazenados para acompanhamento.
11. O relatório aprovado pode ser exportado em PDF.

## Execução local

### Pré-requisitos

- Node.js e npm.
- Python 3.13, utilizado nos testes locais.
- Git.
- Banco MySQL ou TiDB compatível.
- Credenciais dos serviços de armazenamento e IA.

### Frontend

Na raiz do projeto:

```bash
npm install
npx expo start --web
```

A variável EXPO_PUBLIC_API_URL pode ser utilizada para configurar o endereço da API.

### Backend

Entre na pasta backend:

```bash
cd backend
python -m venv .venv
```

No Windows, ative o ambiente virtual:

```powershell
.\.venv\Scripts\Activate.ps1
```

Instale as dependências:

```bash
python -m pip install -r requirements.txt
```

Configure as variáveis de ambiente necessárias e execute:

```bash
python -m uvicorn main:app --reload
```

A documentação interativa da API estará disponível em:

http://localhost:8000/docs

Para utilizar o backend local no frontend, configure EXPO_PUBLIC_API_URL com http://localhost:8000 antes de iniciar o Expo.

## Configuração do ambiente

As configurações sensíveis devem ser armazenadas exclusivamente no ambiente do backend.

Principais variáveis:

| Variável | Finalidade |
|---|---|
| DB_HOST | Endereço do banco |
| DB_PORT | Porta do banco |
| DB_USER | Usuário do banco |
| DB_PASSWORD | Senha do banco |
| DB_NAME | Nome do banco |
| DB_SSL_ENABLED | Ativação da conexão TLS |
| DB_SSL_CA | Caminho opcional do certificado CA |
| JWT_SECRET_KEY | Chave de autenticação |
| REGISTRATION_INVITE_CODE | Código de autorização de cadastro |
| FRONTEND_URL | Origens autorizadas do frontend |
| SUPABASE_URL | Endereço do Supabase |
| SUPABASE_SERVICE_ROLE_KEY | Credencial do armazenamento |
| SUPABASE_BUCKET | Bucket privado de fotografias |
| SUPABASE_CONSENT_BUCKET | Bucket privado de consentimentos |
| STORAGE_REQUIRED | Exigência de armazenamento remoto |

Também devem ser configuradas as credenciais dos provedores de inteligência artificial conforme a implementação do backend.

Para conexões remotas com o TiDB, deve ser utilizada a configuração TLS com verificação do certificado do servidor.

Nenhuma senha, token ou chave privada deve ser incluída no repositório.

## Testes automatizados

### Backend

```bash
cd backend
python -m pip install pytest
python -m pytest -v
```

### Frontend

Na raiz do projeto:

```bash
npx tsc --noEmit
```

### Resultados da validação técnica

Na execução realizada em 30/11/2026:

- 89 testes automatizados do backend aprovados.
- Nenhum teste automatizado reprovado.
- Verificação TypeScript concluída sem erros.

Os testes abrangem normalização de respostas, validação de coordenadas, auditoria de contornos, confiança autodeclarada, estimativas geométricas, segmentação profissional e consistência da avaliação T.I.M.E.S.

Também foram realizados testes funcionais de autenticação, prontuários, avaliações, revisão profissional e exportação de relatórios.

Esses resultados representam validação técnica e funcional, não comprovação de eficácia ou precisão clínica.

## Segurança e privacidade

O sistema implementa mecanismos de:

- Autenticação por JWT.
- Armazenamento de senhas por hash.
- Restrição de cadastro mediante convite.
- Controle de acesso aos prontuários.
- Comunicação criptografada por HTTPS e TLS.
- Armazenamento privado de fotografias e documentos.
- URLs temporárias para acesso autorizado aos arquivos.
- Registro de auditoria.
- Preservação das fotografias originais.
- Revisão e aprovação profissional.

Os mecanismos implementados não constituem, isoladamente, certificação de segurança ou comprovação de conformidade integral com a LGPD.

## Limitações

- A qualidade das respostas depende das informações fornecidas e da qualidade das fotografias.
- Os modelos de inteligência artificial podem apresentar resultados divergentes.
- A confiança autodeclarada não representa acurácia clínica comprovada.
- Fotografias bidimensionais não permitem avaliar integralmente todas as características clínicas.
- As estimativas geométricas não representam necessariamente a área real da lesão.
- As propostas automatizadas de tecidos e marcações exigem revisão profissional.
- O funcionamento depende da disponibilidade dos serviços externos.
- A utilização clínica real exige validação adicional e observância dos requisitos éticos, legais e institucionais.

## Disponibilidade

Frontend:

https://avaliaetrata-backend.vercel.app/

Documentação da API:

https://avalia-trata-api.onrender.com/docs

## Finalidade acadêmica

Projeto desenvolvido para fins acadêmicos, com foco na aplicação de tecnologias de desenvolvimento de software e inteligência artificial como ferramentas de apoio ao profissional de enfermagem.
