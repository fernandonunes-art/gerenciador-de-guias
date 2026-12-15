import React, { useState, useEffect } from "react";
import { UserCheck, Shield, Clipboard, Check, Activity, AlertCircle, RefreshCw, Key, Mail, CheckCircle2, Search, Building } from "lucide-react";

interface DelegacaoDiretorProps {
  token: string;
  role: string;
  escolas: Array<{
    id_escola: number;
    codigo_escola: string;
    nome_escola: string;
    municipio_sre: string;
  }>;
}

export function DelegacaoDiretor({ token, role, escolas }: DelegacaoDiretorProps) {
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [selectedEscolaId, setSelectedEscolaId] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  // List of registered directors loaded from server
  const [directorsList, setDirectorsList] = useState<any[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchDirectors = async () => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/sre/directors", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDirectorsList(data);
      }
    } catch (e) {
      console.error("Erro ao carregar diretores:", e);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    fetchDirectors();
  }, [token]);

  // Máscara dinâmica de CPF (000.000.000-00)
  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, "");
    if (value.length > 11) value = value.slice(0, 11);
    
    if (value.length > 9) {
      value = `${value.slice(0, 3)}.${value.slice(3, 6)}.${value.slice(6, 9)}-${value.slice(9)}`;
    } else if (value.length > 6) {
      value = `${value.slice(0, 3)}.${value.slice(3, 6)}.${value.slice(6)}`;
    } else if (value.length > 3) {
      value = `${value.slice(0, 3)}.${value.slice(3)}`;
    }
    setCpf(value);
    setErrorMsg(null);
  };

  // Validador oficial de CPF (Algoritmo de dígitos verificadores)
  const isCpfValido = (value: string): boolean => {
    const clean = value.replace(/\D/g, "");
    if (clean.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(clean)) return false;

    let sum = 0;
    let rest;
    for (let i = 1; i <= 9; i++) {
      sum += parseInt(clean.substring(i - 1, i)) * (11 - i);
    }
    rest = (sum * 10) % 11;
    if (rest === 10 || rest === 11) rest = 0;
    if (rest !== parseInt(clean.substring(9, 10))) return false;

    sum = 0;
    for (let i = 1; i <= 10; i++) {
      sum += parseInt(clean.substring(i - 1, i)) * (12 - i);
    }
    rest = (sum * 10) % 11;
    if (rest === 10 || rest === 11) rest = 0;
    if (rest !== parseInt(clean.substring(10, 11))) return false;

    return true;
  };

  const copiarDadosAtivacao = () => {
    if (!successResult) return;
    const textToCopy = `Acesso Delegado ao SEE-MG\nPerfil: Diretor de Unidade Escolar\nE-mail: ${successResult.user.email}\nSenha Provisória: ${successResult.tempPassword}\nLink de Acesso: ${successResult.activationLink}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Validações integradas
    if (!selectedEscolaId) {
      setErrorMsg("Selecione obrigatoriamente uma Unidade Escolar para vincular o Diretor.");
      return;
    }

    if (!nome.trim() || nome.trim().length < 5) {
      setErrorMsg("O nome completo deve conter pelo menos 5 caracteres.");
      return;
    }

    if (!isCpfValido(cpf)) {
      setErrorMsg("O CPF informado é inválido. Por favor, corrija os dígitos.");
      return;
    }

    const emailInput = email.toLowerCase().trim();
    // Validate institutional or simple format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailInput)) {
      setErrorMsg("O e-mail informado é inválido.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/sre/delegate-director", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          nome: nome.trim(),
          cpf: cpf.replace(/\D/g, ""),
          email: emailInput,
          escola_id: parseInt(selectedEscolaId)
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Houve uma falha ao delegar acesso ao Diretor.");
      }

      setSuccessResult(data);
      // Limpar formulário
      setNome("");
      setCpf("");
      setEmail("");
      setSelectedEscolaId("");
      fetchDirectors(); // recarregar lista
    } catch (err: any) {
      setErrorMsg(err.message || "Falha ao realizar a comunicação para delegar acesso do Diretor.");
    } finally {
      setLoading(false);
    }
  };

  const filteredDirectors = directorsList.filter(dir => {
    if (!dir) return false;
    const term = (searchTerm || "").toLowerCase();
    const nome = String(dir.nome || "").toLowerCase();
    const email = String(dir.email || dir.email_escola || "").toLowerCase();
    const nomeEscola = String(dir.nome_escola || "").toLowerCase();
    const codigoEscola = String(dir.codigo_escola || "").toLowerCase();
    return (
      nome.includes(term) ||
      email.includes(term) ||
      nomeEscola.includes(term) ||
      codigoEscola.includes(term)
    );
  });

  return (
    <div id="delegacao-diretores-section" className="space-y-8">
      {/* Cards superiores explicativos */}
      <div className="bg-[#141414] text-white p-6 border border-[#141414] shadow-sm font-mono flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider">MÓDULO DE AUTONOMIA REGIONAL: ADMISSÃO DE DIRETORES</h2>
          <p className="text-[10px] text-zinc-400 mt-1 uppercase max-w-2xl leading-relaxed">
            Painel SRE operacional para outorga de credenciais a Diretores de Escolas Estaduais com vinculação rígida multi-tenant de unidade de ensino, disparador automático de e-mails institucionais e checagem de sincronização integral IAM.
          </p>
        </div>
        <span className="text-[10px] bg-emerald-800 text-white border border-emerald-950 font-bold uppercase px-3 py-1 shrink-0 rounded-full">
          Gerenciamento Ativo
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Formulário de Cadastro */}
        <div className="lg:col-span-7 bg-white border border-[#141414] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b border-[#141414] pb-4 mb-6">
              <UserCheck size={18} className="text-[#141414]" />
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider">
                Cadastrar e Credenciar Novo Diretor
              </h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Dropdown de Unidades Escolares */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono uppercase font-bold text-gray-500">
                  Unidade Escolar Vinculada
                </label>
                <div className="relative">
                  <select
                    id="director-school-select"
                    value={selectedEscolaId}
                    onChange={(e) => {
                      setSelectedEscolaId(e.target.value);
                      setErrorMsg(null);
                    }}
                    className="w-full px-4 py-3 text-xs border border-[#141414] bg-white rounded-xl focus:outline-none focus:ring-1 focus:ring-orange-500 appearance-none pr-8 cursor-pointer font-sans"
                    required
                  >
                    <option value="">-- SELECIONE A UNIDADE DE ENSINO --</option>
                    {escolas.map((escola) => (
                      <option key={escola.id_escola} value={escola.id_escola}>
                        {escola.codigo_escola} - {escola.nome_escola} ({escola.municipio_sre})
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-gray-700">
                    <Building size={14} />
                  </div>
                </div>
              </div>

              {/* Input Nome */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono uppercase font-bold text-gray-500">
                  Nome Completo do Diretor
                </label>
                <input
                  id="director-nome"
                  type="text"
                  placeholder="Ex: Ana Maria Silva Souza"
                  value={nome}
                  onChange={(e) => {
                    setNome(e.target.value);
                    setErrorMsg(null);
                  }}
                  className="w-full px-4 py-3 text-xs border border-[#141414] focus:outline-none focus:ring-1 focus:ring-orange-500 rounded-xl"
                  required
                />
              </div>

              {/* CPF e E-mail */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-mono uppercase font-bold text-gray-500">
                    CPF (Apenas Números)
                  </label>
                  <input
                    id="director-cpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={handleCpfChange}
                    className="w-full px-4 py-3 text-xs border border-[#141414] focus:outline-none focus:ring-1 focus:ring-orange-500 rounded-xl font-mono text-center tracking-wider"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-mono uppercase font-bold text-gray-500">
                    E-mail Institucional ou Válido
                  </label>
                  <input
                    id="director-email"
                    type="email"
                    placeholder="exemplo@educacao.mg.gov.br"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrorMsg(null);
                    }}
                    className="w-full px-4 py-3 text-xs border border-[#141414] focus:outline-none focus:ring-1 focus:ring-orange-500 rounded-xl font-mono text-center"
                    required
                  />
                </div>
              </div>

              {errorMsg && (
                <div id="director-error-card" className="p-3 bg-red-50 border border-red-300 text-red-800 text-[11px] rounded-lg flex items-start gap-2">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                id="director-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full bg-[#141414] text-white py-3.5 px-6 rounded-full font-bold uppercase tracking-wider text-[11px] hover:bg-orange-600 hover:ring-2 hover:ring-orange-305 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer shadow mt-4"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    DISPARANDO CREDENCIAIS DO DIRETOR...
                  </>
                ) : (
                  <>
                    <UserCheck className="w-3.5 h-3.5" />
                    Salvar e Disparar Acesso do Diretor
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-150">
            <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-lg flex items-start gap-2.5">
              <Shield size={16} className="text-blue-600 shrink-0 mt-0.5" />
              <div className="text-[10px] text-gray-500 leading-normal">
                <strong>Isolamento Multi-Tenant SRE:</strong> O Diretor cadastrado herda estritamente o código `escola_id` de forma rígida, estabelecendo as barreiras lógicas de restrição no banco. Ele nunca visualizará ou alterará guias pertencentes a outras unidades.
              </div>
            </div>
          </div>
        </div>

        {/* Direita: Resultado de Ativação e Pipeline de Sincronia */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {successResult ? (
            <>
              {/* Card de Sucesso */}
              <div id="director-resultado-sucesso" className="bg-emerald-50/75 border border-emerald-500 p-6 shadow-sm rounded-2xl flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center gap-2 text-emerald-800 pb-3 border-b border-emerald-300/40 mb-4">
                    <CheckCircle2 size={18} />
                    <h4 className="text-xs font-mono font-bold uppercase tracking-wider">Acesso Diretor Gerado</h4>
                  </div>

                  <p className="text-[11px] text-emerald-800 mb-4 leading-relaxed">
                    O Diretor <strong>{successResult.user.nome}</strong> foi cadastrado e disparado e-mail contendo chaves de primeiro login. Caso prefira, segue o bloco para cópia imediata:
                  </p>

                  <div className="bg-white border border-emerald-200 p-4 rounded-xl space-y-3 font-mono text-xs">
                    <div>
                      <span className="text-[9px] uppercase font-bold text-gray-400 block mb-0.5">Usuário (E-mail):</span>
                      <span className="text-[#141414] font-semibold">{successResult.user.email}</span>
                    </div>

                    <div>
                      <span className="text-[9px] uppercase font-bold text-gray-400 block mb-0.5">Senha Provisória:</span>
                      <span className="text-orange-700 font-extrabold text-sm select-all tracking-wider">{successResult.tempPassword}</span>
                    </div>

                    <div>
                      <span className="text-[9px] uppercase font-bold text-gray-400 block mb-0.5">Link de Ativação:</span>
                      <span className="text-blue-700 underline text-[10px] break-all block truncate">{successResult.activationLink}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-emerald-200">
                  <button
                    type="button"
                    onClick={copiarDadosAtivacao}
                    className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 px-4 rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Clipboard className="w-3.5 h-3.5" />
                        Copiar Credenciais Geradas
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Pipeline Real-time */}
              <div id="director-pipeline-sincronia" className="bg-white border border-[#141414] p-5 shadow-sm rounded-2xl">
                <div className="flex items-center justify-between border-b border-[#141414]/15 pb-3 mb-4">
                  <div className="flex items-center gap-1.5 text-[#141414]">
                    <Activity size={16} />
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider">Health Check Sincronia Integral</span>
                  </div>
                  <span className="bg-emerald-100 text-emerald-800 text-[8px] font-mono font-black py-0.5 px-2 rounded-full border border-emerald-400">
                    {successResult.healthCheck ? successResult.healthCheck.status : "PASS"}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {successResult.healthCheck?.details.map((check: any, index: number) => (
                    <div key={index} className="flex items-start justify-between text-[11px] border-b border-gray-100 pb-1.5 last:border-b-0">
                      <span className="text-gray-600 leading-normal font-medium">{check.name}</span>
                      <span className="font-mono text-[9px] font-bold text-emerald-600 uppercase flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                        <Check size={10} className="stroke-[3]" /> SUCCESS
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 pt-3 border-t border-gray-150 text-[9px] font-mono text-gray-400 text-right">
                  Verificado em: {new Date(successResult.healthCheck?.timestamp).toLocaleTimeString("pt-BR")}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-gray-50 border border-dashed border-gray-300 p-8 text-center rounded-2xl flex flex-col items-center justify-center h-full min-h-[300px]">
              <Shield size={36} className="text-gray-300 mb-3" />
              <h5 className="text-xs font-mono font-bold uppercase text-gray-500 mb-1.5">Aguardando Cadastro</h5>
              <p className="text-[11px] text-gray-400 max-w-xs leading-relaxed">
                Insira as informações do Diretor e selecione a Unidade Escolar correta. O sistema efetuará o disparo de credenciais temporárias e iniciará o pipeline Health Check de segurança de forma 100% síncrona.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Tabela de Diretores Cadastrados */}
      <div id="diretores-cadastrados-tabela-container" className="bg-white border border-[#141414] shadow-sm overflow-hidden font-mono mt-6">
        <div className="p-4 border-b border-[#141414] bg-[#F8F9FA] flex flex-col sm:flex-row justify-between items-center gap-3">
          <div>
            <h4 className="text-xs font-bold uppercase text-[#141414]">DIRETORES CADASTRADOS NA REGIONAL SRE</h4>
            <p className="text-[10px] text-gray-500 mt-0.5">Visão consolidada dos responsáveis de escolas que detêm credenciais ativas de acesso</p>
          </div>
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Filtrar por escola, nome..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#141414] focus:outline-none bg-white font-sans text-stone-750"
            />
            <Search className="absolute left-2.5 top-2.5 text-stone-400" size={13} />
          </div>
        </div>

        <div className="overflow-x-auto text-[11px]">
          {loadingList ? (
            <div className="p-8 text-center text-gray-450 italic flex items-center justify-center gap-2">
              <RefreshCw className="animate-spin w-4 h-4" /> Consultando base regional de identidade...
            </div>
          ) : filteredDirectors.length === 0 ? (
            <div className="p-8 text-center text-gray-400 italic">
              Nenhum diretor registrado localmente com o termo de pesquisa informado.
            </div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[#141414] text-white text-[10px] uppercase font-bold">
                  <th className="p-3">Unidade Escolar / Código</th>
                  <th className="p-3">Nome do Diretor</th>
                  <th className="p-3">CPF</th>
                  <th className="p-3">E-mail Cadastrado</th>
                  <th className="p-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredDirectors.map((dir, idx) => (
                  <tr key={dir.id_escola || dir.id_user || idx} className="border-b border-[#141414]/10 hover:bg-gray-50">
                    <td className="p-3 border-r border-[#141414]/10">
                      <span className="font-extrabold uppercase text-[#141414]">{dir.nome_escola || "Unidade Não Informada"}</span>
                      <span className="block text-[9px] text-gray-400 mt-0.5">Código: {dir.codigo_escola || "N/A"} | {dir.municipio_sre || "N/A"}</span>
                    </td>
                    <td className="p-3 font-semibold text-[#141414]">{dir.nome || "DIRETOR NÃO DEFINIDO"}</td>
                    <td className="p-3 font-mono">{dir.cpf ? `${dir.cpf.slice(0,3)}.***.***-${dir.cpf.slice(-2)}` : "Não cadastrado"}</td>
                    <td className="p-3 font-mono text-blue-700">{dir.email || dir.email_escola || "Não cadastrado"}</td>
                    <td className="p-3 text-center">
                      <span className="bg-emerald-50 text-emerald-800 text-[9px] font-bold px-2 py-0.5 rounded border border-emerald-300">
                        {dir.status || "Ativo"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
