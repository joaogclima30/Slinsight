import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { buscarUsuarioAtual, entrar, sair } from './services/auth'
import type { UsuarioAutenticado } from './services/auth'
import './App.css'
import CadastroForm from './components/CadastroForm'
import MinhasOcorrencias from './components/MinhasOcorrencias'
import NovaOcorrenciaForm from './components/NovaOcorrenciaForm'

function mensagemDeErro(erro: unknown): string {
  if (erro instanceof TypeError) {
    return 'Não foi possível conectar à API. Confira se ela está funcionando.'
  }

  return erro instanceof Error
      ? erro.message
      : 'Ocorreu um problema. Tente novamente.'
}

function App() {
  const [usuario, setUsuario] = useState<UsuarioAutenticado | null>(null)
  const [verificando, setVerificando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [tela, setTela] = useState<'login' | 'cadastro'>('login')
  const [aviso, setAviso] = useState('')
  const [novaOcorrenciaAberta, setNovaOcorrenciaAberta] = useState(false)
  const [versaoLista, setVersaoLista] = useState(0)
  const [avisoOcorrencia, setAvisoOcorrencia] = useState('')

  useEffect(() => {
    let ativo = true

    buscarUsuarioAtual()
        .then((usuarioAtual) => {
          if (ativo) setUsuario(usuarioAtual)
        })
        .catch((falha: unknown) => {
          if (ativo) setErro(mensagemDeErro(falha))
        })
        .finally(() => {
          if (ativo) setVerificando(false)
        })

    return () => {
      ativo = false
    }
  }, [])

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

  async function encerrarSessao() {
    if (enviando) return

    setErro('')
    setAviso('')
    setEnviando(true)

    try {
      await sair()
      setUsuario(null)
      setNovaOcorrenciaAberta(false)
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

  return (
      <main className="pagina-acesso">
        <section className="apresentacao" aria-labelledby="titulo-projeto">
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
        </section>

        <section className="area-formulario">
          <div
              className={
                usuario
                    ? 'cartao-acesso com-ocorrencias'
                    : 'cartao-acesso'
              }
          >
            {verificando ? (
                <p role="status">Verificando sua sessão…</p>
            ) : usuario ? (
                <>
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

                  {novaOcorrenciaAberta ? (
                      <NovaOcorrenciaForm
                          aoConcluir={() => {
                            setNovaOcorrenciaAberta(false)
                            setVersaoLista((valor) => valor + 1)
                            setAvisoOcorrencia('Ocorrência registrada com sucesso!')
                          }}
                          aoCancelar={() => {
                            setNovaOcorrenciaAberta(false)
                          }}
                      />
                  ) : (
                      <>
                        <div className="acoes-conta">
                          <button
                              type="button"
                              disabled={enviando}
                              onClick={() => {
                                setErro('')
                                setAvisoOcorrencia('')
                                setNovaOcorrenciaAberta(true)
                              }}
                          >
                            Nova ocorrência
                          </button>

                          <button
                              type="button"
                              className="botao-secundario"
                              disabled={enviando}
                              onClick={encerrarSessao}
                          >
                            {enviando ? 'Saindo…' : 'Sair da conta'}
                          </button>
                        </div>

                        {avisoOcorrencia && (
                            <p className="mensagem-sucesso" role="status">
                              {avisoOcorrencia}
                            </p>
                        )}

                        <MinhasOcorrencias
                            key={`${usuario.id}:${versaoLista}`}
                            usuarioId={usuario.id}
                            aoSessaoExpirada={() => {
                              setUsuario(null)
                              setSenha('')
                              setErro('Sua sessão expirou. Entre novamente.')
                              setAviso('')
                              setAvisoOcorrencia('')
                              setNovaOcorrenciaAberta(false)
                              setTela('login')
                            }}
                        />
                      </>
                  )}
                </>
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
                  <h2>Entre na sua conta</h2>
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
                </>
            )}
          </div>
        </section>
      </main>
  )
}

export default App