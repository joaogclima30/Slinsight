import ApresentacaoProjeto from './components/ApresentacaoProjeto'
import RecursosProjeto from './components/RecursosProjeto'
import EntradaDemonstracao from './components/EntradaDemonstracao'
import PainelDemonstracao from './components/PainelDemonstracao'
import { demonstracaoAtiva, entrarDemonstracao, geracaoDemo, reiniciarDemonstracao, sairDemonstracao, SOMENTE_DEMONSTRACAO } from './demo/estado.ts'
import { EVENTO_RESPOSTA_API } from './services/api'
import { ErroApi } from './services/erros'
import TituloPagina from './components/TituloPagina'
import IndicadoresAdministrativos from './components/IndicadoresAdministrativos'
import { Fragment, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { buscarUsuarioAtual, entrar, sair } from './services/auth'
import type { UsuarioAutenticado } from './services/auth'
import './App.css'
import CadastroForm from './components/CadastroForm'
import GestaoAdministradores from './components/GestaoAdministradores'
import GestaoCategorias from './components/GestaoCategorias'
import MapaRegional from './components/MapaRegional'
import MinhasOcorrencias from './components/MinhasOcorrencias'
import NovaOcorrenciaForm from './components/NovaOcorrenciaForm'
import NavegacaoAdministrativa from './components/NavegacaoAdministrativa'
import type { TelaPainel } from './components/NavegacaoAdministrativa'

function mensagemDeErro(erro: unknown): string {
  if (erro instanceof TypeError) {
    return 'Não foi possível conectar à API. Tente novamente.'
  }

  return erro instanceof Error
      ? erro.message
      : 'Ocorreu um problema. Tente novamente.'
}

function App() {
  const [usuario, setUsuario] = useState<UsuarioAutenticado | null>(null)
  const [verificando, setVerificando] = useState(true)
  const [versaoDemo, setVersaoDemo] = useState(0)
  const emDemonstracao = demonstracaoAtiva()
  const paginaPublica = !usuario && !emDemonstracao
  const [enviando, setEnviando] = useState(false)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [tela, setTela] = useState<'login' | 'cadastro'>('login')
  const [aviso, setAviso] = useState('')
  const [telaOcorrencias, setTelaOcorrencias] =
      useState<TelaPainel | 'nova'>('lista')
  const [telaAntesDaNova, setTelaAntesDaNova] = useState<TelaPainel>('lista')
  const [versaoLista, setVersaoLista] = useState(0)
  const [avisoOcorrencia, setAvisoOcorrencia] = useState('')
  const telaPainel: TelaPainel = usuario?.perfil === 'ADMIN' && telaOcorrencias !== 'nova'
      ? telaOcorrencias : 'lista'

  useEffect(() => {
    let ativo = true
    const geracao = geracaoDemo()

    buscarUsuarioAtual()
        .then((usuarioAtual) => {
          if (ativo && geracao === geracaoDemo()) setUsuario(usuarioAtual)
        })
        .catch((falha: unknown) => {
          if (ativo && geracao === geracaoDemo()) setErro(mensagemDeErro(falha))
        })
        .finally(() => {
          if (ativo) setVerificando(false)
        })

    return () => {
      ativo = false
    }
  }, [])

  useEffect(() => {
    if (!usuario) return
    const usuarioDaSessao = usuario
    let ativo = true
    let temporizador: number | null = null
    let consultando = false
    let repetir = false

    function encerrarLocalmente(mensagem: string) {
      setUsuario(null)
      setSenha('')
      setErro(mensagem)
      setAviso('')
      setAvisoOcorrencia('')
      setTelaOcorrencias('lista')
      setTela('login')
    }

    async function conferirSessao() {
      if (!ativo) return
      if (consultando) { repetir = true; return }
      consultando = true
      try {
        const atual = await buscarUsuarioAtual()
        if (!ativo) return
        if (!atual) {
          encerrarLocalmente('Sua sessão expirou. Entre novamente.')
        } else if (atual.id !== usuarioDaSessao.id || atual.perfil !== usuarioDaSessao.perfil) {
          setUsuario(atual)
          setTelaOcorrencias('lista')
          setVersaoLista((valor) => valor + 1)
          setAvisoOcorrencia('Seu perfil foi atualizado. As opções de acesso foram ajustadas.')
          setErro('')
        } else if (atual.nome !== usuarioDaSessao.nome || atual.email !== usuarioDaSessao.email) {
          setUsuario(atual)
        }
      } catch (falha: unknown) {
        if (ativo && falha instanceof ErroApi && falha.status === 403) {
          encerrarLocalmente(falha.message)
        }
        // Falha de rede não encerra uma sessão nem repete uma escrita.
      } finally {
        consultando = false
        if (ativo && repetir) { repetir = false; agendar() }
      }
    }

    function agendar() {
      if (document.visibilityState !== 'visible' || temporizador !== null) return
      temporizador = window.setTimeout(() => {
        temporizador = null
        void conferirSessao()
      }, 80)
    }

    window.addEventListener(EVENTO_RESPOSTA_API, agendar)
    window.addEventListener('focus', agendar)
    document.addEventListener('visibilitychange', agendar)
    return () => {
      ativo = false
      if (temporizador !== null) window.clearTimeout(temporizador)
      window.removeEventListener(EVENTO_RESPOSTA_API, agendar)
      window.removeEventListener('focus', agendar)
      document.removeEventListener('visibilitychange', agendar)
    }
  }, [usuario])

  async function enviarLogin(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()

    if (enviando) return

    setErro('')
    setAviso('')
    setEnviando(true)

    try {
      const usuarioAtual = await entrar(email, senha)
      setUsuario(usuarioAtual)
    } catch (falha: unknown) {
      setErro(mensagemDeErro(falha))
    } finally {
      setSenha('')
      setEnviando(false)
    }
  }

  function voltarAoLoginPorSessaoExpirada() {
    setUsuario(null)
    setSenha('')
    setErro('Sua sessão expirou. Entre novamente.')
    setAviso('')
    setAvisoOcorrencia('')
    setTelaOcorrencias('lista')
    setTela('login')
  }

  async function encerrarSessao() {
    if (enviando) return

    setErro('')
    setAviso('')
    setEnviando(true)

    try {
      await sair()
      setUsuario(null)
      setTelaOcorrencias('lista')
      setAvisoOcorrencia('')
      setVersaoLista(0)
      setTela('login')
      setEmail('')
      setSenha('')
    } catch (falha: unknown) {
      setErro(mensagemDeErro(falha))
    } finally {
      setEnviando(false)
    }
  }

  function abrirPerfilDemo(perfil: UsuarioAutenticado['perfil'], reiniciar = false) {
    const atual = reiniciar ? reiniciarDemonstracao(perfil) : entrarDemonstracao(perfil)
    setUsuario(atual)
    setVerificando(false)
    setTelaOcorrencias('lista')
    setTelaAntesDaNova('lista')
    setVersaoDemo((valor) => valor + 1)
    setErro('')
    setAviso('')
    setSenha('')
    setEmail('')
    setAvisoOcorrencia(reiniciar ? 'Demonstração reiniciada.' : '')
  }

  function encerrarDemonstracao() {
    sairDemonstracao()
    setUsuario(null)
    setTelaOcorrencias('lista')
    setVersaoDemo((valor) => valor + 1)
    setTela('login')
    setErro('')
    setAviso('')
    setAvisoOcorrencia('')
    setEmail('')
    setSenha('')
  }

  return (
      <main className={`pagina-acesso${paginaPublica ? ' pagina-publica' : ''}`}>
        <a className="pular-conteudo" href="#conteudo-principal">Pular para o conteúdo</a>
        {paginaPublica ? <ApresentacaoProjeto /> : <section className="apresentacao" aria-labelledby="titulo-projeto">
          <span className="marca">SL INSIGHT</span>

          <div>
            <p className="etiqueta">SÃO LUÍS E REGIÃO</p>
            <h1 id="titulo-projeto">Uma cidade melhor começa com você.</h1>
            <p className="descricao">
              Registre problemas da sua região e acompanhe o andamento
              das ocorrências.
            </p>
          </div>

          <p className="rodape-regiao">
            São Luís · São José de Ribamar · Paço do Lumiar · Raposa
          </p>
        </section>}

        <section className="area-formulario" id="conteudo-principal" tabIndex={-1} aria-label="Área de acesso e ocorrências">
          <div
              className={
                usuario
                    ? 'cartao-acesso com-ocorrencias'
                    : 'cartao-acesso'
              }
          >
            {emDemonstracao && (
                <PainelDemonstracao perfil={usuario?.perfil}
                    aoTrocar={abrirPerfilDemo}
                    aoReiniciar={() => abrirPerfilDemo(usuario?.perfil ?? 'CIDADAO', true)}
                    aoSair={encerrarDemonstracao} />
            )}
            {verificando ? (
                <p role="status">Verificando sua sessão…</p>
            ) : usuario ? (
                <Fragment key={versaoDemo}>
                  <p className="etiqueta">ACESSO CONFIRMADO</p>
                  <h2>Olá, {usuario.nome}.</h2>
                  <p className="texto-secundario">
                    Você entrou no SL Insight.
                  </p>

                  <dl className="dados-usuario">
                    <div>
                      <dt>E-mail</dt>
                      <dd>{usuario.email}</dd>
                    </div>
                    <div>
                      <dt>Perfil</dt>
                      <dd>
                        {usuario.perfil === 'ADMIN'
                            ? 'Administrador'
                            : 'Cidadão'}
                      </dd>
                    </div>
                  </dl>

                  {erro && (
                      <p className="mensagem-erro" role="alert">
                        {erro}
                      </p>
                  )}

                  {telaOcorrencias === 'nova' ? (
                      <NovaOcorrenciaForm
                          aoSessaoExpirada={voltarAoLoginPorSessaoExpirada}
                          aoConcluir={() => {
                            setTelaOcorrencias('lista')
                            setVersaoLista((valor) => valor + 1)
                            setAvisoOcorrencia('Ocorrência registrada com sucesso!')
                          }}
                          aoCancelar={() => {
                            setTelaOcorrencias(telaAntesDaNova)
                          }}
                      />
                  ) : (
                      <>
                        {usuario.perfil === 'ADMIN' && (
                            <NavegacaoAdministrativa atual={telaPainel} bloqueado={enviando}
                                aoSelecionar={(destino) => {
                                  setErro('')
                                  setAvisoOcorrencia('')
                                  setTelaOcorrencias(destino)
                                }} />
                        )}

                        <div className="acoes-conta">
                          <button type="button" disabled={enviando}
                              onClick={() => {
                                setErro('')
                                setAvisoOcorrencia('')
                                setTelaAntesDaNova(telaPainel)
                                setTelaOcorrencias('nova')
                              }}>
                            Nova ocorrência
                          </button>
                          <button type="button" className="botao-secundario"
                              disabled={enviando} onClick={encerrarSessao}>
                            {enviando ? 'Saindo…' : 'Sair da conta'}
                          </button>
                        </div>

                        {avisoOcorrencia && (
                            <p className="mensagem-sucesso" role="status">
                              {avisoOcorrencia}
                            </p>
                        )}

                        {telaPainel === 'mapa' && (
                            <MapaRegional aoSessaoExpirada={voltarAoLoginPorSessaoExpirada} />
                        )}
                        {telaPainel === 'indicadores' && (
                            <IndicadoresAdministrativos aoSessaoExpirada={voltarAoLoginPorSessaoExpirada} />
                        )}
                        {telaPainel === 'categorias' && (
                            <GestaoCategorias aoSessaoExpirada={voltarAoLoginPorSessaoExpirada} />
                        )}
                        {telaPainel === 'administradores' && (
                            <GestaoAdministradores aoSessaoExpirada={voltarAoLoginPorSessaoExpirada} />
                        )}
                        {(telaPainel === 'lista' || telaPainel === 'fila') && (
                            <MinhasOcorrencias
                                key={`${usuario.id}:${versaoLista}:${telaPainel}`}
                                usuarioId={usuario.id}
                                administrativa={telaPainel === 'fila'}
                                aoSessaoExpirada={voltarAoLoginPorSessaoExpirada}
                            />
                        )}
                      </>
                  )}
                </Fragment>
            ) : SOMENTE_DEMONSTRACAO || emDemonstracao ? (
                <EntradaDemonstracao somente aoEntrar={abrirPerfilDemo} />
            ) : tela === 'cadastro' ? (
                <CadastroForm
                    aoConcluir={(emailCadastrado) => {
                      setEmail(emailCadastrado)
                      setSenha('')
                      setErro('')
                      setAviso('Conta criada! Entre com seu e-mail e senha.')
                      setTela('login')
                    }}
                    aoVoltar={() => {
                      setErro('')
                      setAviso('')
                      setTela('login')
                    }}
                />
            ) : (
                <>
                  <p className="etiqueta">BEM-VINDO AO SL INSIGHT</p>
                  <TituloPagina nivel="h2">Entre na sua conta</TituloPagina>
                  <p className="texto-secundario">
                    Use seu e-mail e senha para continuar.
                  </p>

                  {aviso && (
                    <p className="mensagem-sucesso" role="status">
                      {aviso}
                    </p>
                  )}

                  <form onSubmit={enviarLogin} aria-busy={enviando}>
                    <div className="campo">
                      <label htmlFor="email">E-mail</label>
                      <input
                          id="email"
                          name="email"
                          type="email"
                          autoComplete="username"
                          placeholder="voce@exemplo.com"
                          value={email}
                          onChange={(evento) => setEmail(evento.target.value)}
                          disabled={enviando}
                          required
                      />
                    </div>

                    <div className="campo">
                      <label htmlFor="senha">Senha</label>
                      <input
                          id="senha"
                          name="senha"
                          type="password"
                          autoComplete="current-password"
                          value={senha}
                          onChange={(evento) => setSenha(evento.target.value)}
                          disabled={enviando}
                          required
                      />
                    </div>

                    {erro && <p className="mensagem-erro" role="alert">{erro}</p>}

                    <button type="submit" disabled={enviando}>
                      {enviando ? 'Entrando…' : 'Entrar'}
                    </button>
                  </form>

                  <button
                      type="button"
                      className="botao-secundario"
                      disabled={enviando}
                      onClick={() => {
                        setErro('')
                        setAviso('')
                        setSenha('')
                        setTela('cadastro')
                      }}
                  >
                    Ainda não tenho conta — cadastrar
                  </button>
                  <EntradaDemonstracao aoEntrar={abrirPerfilDemo} bloqueado={enviando} />
                </>
            )}
          </div>
        </section>
        {paginaPublica && <RecursosProjeto />}
      </main>
  )
}

export default App
