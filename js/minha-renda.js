
import { supabase } from "./supabase.js";
import { avisarB6, confirmarB6, perguntarB6 } from "./modais.js";

// ==========================================
// 1. FUNÇÕES AUXILIARES
// ==========================================

const $ = id => document.getElementById(id);

function formatarMoeda(valor) {

    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function somar(rendas) {

    return rendas.reduce(
        (total, renda) =>
            total + Math.round(Number(renda.valor) * 100),
        0
    ) / 100;
}

function hojeISO() {

    const hoje = new Date();

    return [
        hoje.getFullYear(),
        String(hoje.getMonth() + 1).padStart(2, "0"),
        String(hoje.getDate()).padStart(2, "0")
    ].join("-");
}

function formatarData(data) {

    return data
        ? data.split("-").reverse().join("/")
        : "Sem data";
}

function validarData(data) {

    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        return false;
    }

    const valor = new Date(data);

    return !Number.isNaN(valor.getTime()) &&
        valor.toISOString().slice(0, 10) === data;
}

function validarValor(valor) {

    return Number.isFinite(valor) &&
        valor > 0 &&
        valor < 1000000000000 &&
        Math.abs(
            valor * 100 - Math.round(valor * 100)
        ) < 0.0001;
}

function mostrarMensagem(id, texto, erro = false) {

    const elemento = $(id);

    if (!elemento) return;

    elemento.textContent = texto;

    elemento.classList.toggle("erro", erro);
    elemento.classList.toggle("sucesso", !erro);

    elemento.hidden = !texto;
}

function criarElemento(tag, texto = "", classe = "") {

    const elemento = document.createElement(tag);

    elemento.textContent = texto;

    if (classe) {
        elemento.className = classe;
    }

    return elemento;
}

function criarBotao(texto, classe, acao) {

    const botao = criarElemento(
        "button",
        texto,
        classe
    );

    botao.type = "button";

    botao.addEventListener("click", async function () {

        if (botao.disabled) return;

        botao.disabled = true;

        try {

            await acao();

        } catch (erro) {

            console.error(erro);

            avisarB6(
                erro.message || "Não foi possível concluir a operação."
            );

        } finally {

            botao.disabled = false;
        }
    });

    return botao;
}

// ==========================================
// 2. AUTENTICAÇÃO
// ==========================================

async function obterUsuario() {

    const { data, error } =
        await supabase.auth.getUser();

    if (error || !data?.user) {

        window.location.replace("login.html");

        throw new Error("Usuário não autenticado.");
    }

    return data.user.id;
}

// ==========================================
// 3. IDENTIFICAR RECORRÊNCIA
// ==========================================

function lerRecorrencia(formulario, id) {

    const campo = $(id);

    if (
        !campo ||
        campo.type !== "checkbox" ||
        campo.form !== formulario ||
        campo.disabled
    ) {

        throw new Error(
            "Campo de recorrência indisponível: " + id
        );
    }

    return campo.checked;
}

// ==========================================
// 4. CADASTRAR RENDAS NO SUPABASE
// ==========================================

async function salvarEntradas(
    usuarioId,
    recebimentos,
    recorrente
) {

    console.log(
        "Cadastro recorrente:",
        recorrente
    );

    // RENDA RECORRENTE

    if (recorrente) {

        const { data, error } = await supabase.rpc(

            "criar_renda_recorrente",

            {
                p_recebimentos: recebimentos.map(renda => ({

                    descricao: renda.descricao,

                    tipo: renda.tipo,

                    valor: renda.valor,

                    data: renda.data,

                    status: renda.status

                }))
            }
        );

        if (error) throw error;

        if (!data) {

            throw new Error(
                "Cadastro sem confirmação. Confira seus registros antes de tentar novamente."
            );
        }

        console.log(
            "Recorrência cadastrada:",
            data
        );

        return;
    }

    // RENDA ÚNICA

    const registros = recebimentos.map(renda => ({

        user_id: usuarioId,

        descricao: renda.descricao,

        tipo: renda.tipo,

        valor: renda.valor,

        data: renda.data,

        status: renda.status,

        data_recebimento:
            renda.status === "recebido"
                ? renda.data
                : null

    }));

    const { error } = await supabase
        .from("rendas")
        .insert(registros);

    if (error) throw error;
}

// ==========================================
// 5. VALIDAÇÃO DOS RECEBIMENTOS
// ==========================================

function validarRecebimento(renda) {

    if (
        !renda.descricao ||
        renda.descricao.length > 100 ||
        !["fixa", "variavel"].includes(renda.tipo) ||
        !validarValor(renda.valor) ||
        !validarData(renda.data) ||
        !["previsto", "recebido"].includes(renda.status)
    ) {

        throw new Error(
            "Confira todos os campos do recebimento."
        );
    }

    if (
        renda.status === "recebido" &&
        renda.data > hojeISO()
    ) {

        throw new Error(
            "Pagamentos futuros devem ser cadastrados como previstos."
        );
    }
}

// ==========================================
// 6. FORMULÁRIOS INDIVIDUAIS
// ==========================================

function conectarFormularioIndividual(
    prefixo,
    status,
    formularioId,
    botaoId,
    mensagemId
) {

    const formulario = $(formularioId);

    const botao = $(botaoId);

    formulario.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (botao.disabled) return;

        mostrarMensagem(mensagemId, "");

        botao.disabled = true;

        try {

            // CAPTURAR DADOS DO FORMULÁRIO

            const recebimento = {

                descricao:
                    $(`${prefixo}-descricao`).value.trim(),

                tipo:
                    $(`${prefixo}-tipo`).value,

                valor:
                    Number($(`${prefixo}-valor`).value),

                data:
                    $(`${prefixo}-data`).value,

                status

            };

            // CAPTURAR CHECKBOX ANTES DO ENVIO

            const recorrente = lerRecorrencia(

                formulario,

                `${prefixo}-recorrente`

            );

            validarRecebimento(recebimento);

            const usuarioId = await obterUsuario();

            // SALVAR

            await salvarEntradas(

                usuarioId,

                [recebimento],

                recorrente

            );

            formulario.reset();

            mostrarMensagem(

                mensagemId,

                recorrente
                    ? "Renda mensal cadastrada com sucesso!"
                    : status === "recebido"
                        ? "Recebimento salvo com sucesso!"
                        : "Previsão salva com sucesso!"

            );

            await atualizarAposCadastro();

        } catch (erro) {

            console.error(
                "Erro ao salvar renda:",
                erro
            );

            mostrarMensagem(

                mensagemId,

                "Não foi possível salvar: " +
                (erro.message || "Erro desconhecido."),

                true

            );

        } finally {

            botao.disabled = false;
        }
    });
}

// RENDA RECEBIDA

conectarFormularioIndividual(

    "recebido",

    "recebido",

    "form-renda-recebida",

    "salvar-renda-recebida",

    "mensagem-renda-recebida"

);

// RENDA PREVISTA

conectarFormularioIndividual(

    "previsto",

    "previsto",

    "form-renda-prevista",

    "salvar-renda-prevista",

    "mensagem-renda-prevista"

);

// ==========================================
// 7. SALÁRIO DIVIDIDO
// ==========================================

const formDividido = $("form-renda-dividida");

const botaoDividido = $("renda-dividida-salvar");

function calcularTotalDividido() {

    const valor1 =
        Number($("renda-dividida-valor-1").value) || 0;

    const valor2 =
        Number($("renda-dividida-valor-2").value) || 0;

    const total = (

        Math.round(valor1 * 100) +

        Math.round(valor2 * 100)

    ) / 100;

    $("renda-dividida-total").textContent =
        formatarMoeda(total);
}

formDividido.addEventListener(

    "input",

    calcularTotalDividido

);

formDividido.addEventListener("submit", async function (event) {

    event.preventDefault();

    if (botaoDividido.disabled) return;

    mostrarMensagem("mensagem-renda-dividida", "");

    botaoDividido.disabled = true;

    botaoDividido.textContent = "Salvando...";

    try {

        const descricao =
            $("renda-dividida-descricao").value.trim();

        const tipo =
            $("renda-dividida-tipo").value;

        if (!descricao || descricao.length > 86) {

            throw new Error(
                "Informe um nome de até 86 caracteres."
            );
        }

        const recebimentos = [

            {
                descricao: descricao + " — 1ª parte",

                tipo,

                valor: Number(
                    $("renda-dividida-valor-1").value
                ),

                data:
                    $("renda-dividida-data-1").value,

                status:
                    $("renda-dividida-status-1").value
            },

            {
                descricao: descricao + " — 2ª parte",

                tipo,

                valor: Number(
                    $("renda-dividida-valor-2").value
                ),

                data:
                    $("renda-dividida-data-2").value,

                status:
                    $("renda-dividida-status-2").value
            }
        ];

        const recorrente = lerRecorrencia(

            formDividido,

            "renda-dividida-recorrente"

        );

        recebimentos.forEach(validarRecebimento);

        if (recebimentos[0].data === recebimentos[1].data) {

            throw new Error(
                "Escolha datas diferentes para os pagamentos."
            );
        }

        const usuarioId = await obterUsuario();

        await salvarEntradas(

            usuarioId,

            recebimentos,

            recorrente

        );

        formDividido.reset();

        calcularTotalDividido();

        mostrarMensagem(

            "mensagem-renda-dividida",

            recorrente
                ? "Os dois pagamentos mensais foram cadastrados com sucesso!"
                : "Os dois pagamentos foram cadastrados com sucesso!"

        );

        await atualizarAposCadastro();

    } catch (erro) {

        console.error(
            "Erro ao salvar salário dividido:",
            erro
        );

        mostrarMensagem(

            "mensagem-renda-dividida",

            "Não foi possível salvar: " +
            (erro.message || "Erro desconhecido."),

            true

        );

    } finally {

        botaoDividido.disabled = false;

        botaoDividido.textContent =
            "Salvar os dois pagamentos";
    }
});

// ==========================================
// 8. EDITAR RENDA
// ==========================================

async function editarRenda(renda) {

    const novaDescricao = await perguntarB6(

        "Nova descrição:",

        renda.descricao

    );

    if (novaDescricao === null) return;

    const novoValor = await perguntarB6(

        "Novo valor:",

        String(renda.valor)

    );

    if (novoValor === null) return;

    const novoTipo = await perguntarB6(

        "Tipo de renda (fixa ou variavel):",

        renda.tipo

    );

    if (novoTipo === null) return;

    const novaData = await perguntarB6(

        "Nova data (AAAA-MM-DD):",

        renda.status === "recebido"
            ? renda.data_recebimento || renda.data
            : renda.data

    );

    if (novaData === null) return;

    const descricao = novaDescricao.trim();

    const valor = Number(
        String(novoValor).replace(",", ".")
    );

    const tipo = novoTipo.trim().toLowerCase();

    const data = novaData.trim();

    validarRecebimento({

        descricao,

        valor,

        tipo,

        data,

        status: renda.status

    });

    if (
        renda.status === "previsto" &&
        renda.recorrencia_id &&
        renda.recorrencia_mes &&
        data.slice(0, 7) !== renda.recorrencia_mes.slice(0, 7)
    ) {

        avisarB6(
            "Uma previsão recorrente deve permanecer no mês correspondente."
        );

        return;
    }

    const usuarioId = await obterUsuario();

    const alteracoes = {

        descricao,

        valor,

        tipo,

        data

    };

    if (renda.status === "recebido") {

        alteracoes.data_recebimento = data;
    }

    const { data: atualizadas, error } = await supabase

        .from("rendas")

        .update(alteracoes)

        .eq("id", renda.id)

        .eq("user_id", usuarioId)

        .eq("status", renda.status)

        .select("id");

    if (error) throw error;

    if (atualizadas?.length !== 1) {

        throw new Error(
            "O registro não foi encontrado ou já foi alterado."
        );
    }

    await atualizarAposCadastro();

    avisarB6("Renda atualizada com sucesso!");
}

// ==========================================
// 9. EXCLUIR RENDA
// ==========================================

async function excluirRenda(renda) {

    let texto =

        `Deseja excluir "${renda.descricao}" ` +

        `de ${formatarMoeda(renda.valor)}?`;

    if (renda.recorrencia_id) {

        texto +=

            " Isso exclui apenas este registro. " +

            "Para encerrar os próximos pagamentos, cancele a recorrência.";
    }

    const confirmou = await confirmarB6(texto);

    if (!confirmou) return;

    const usuarioId = await obterUsuario();

    const { data, error } = await supabase

        .from("rendas")

        .delete()

        .eq("id", renda.id)

        .eq("user_id", usuarioId)

        .eq("status", renda.status)

        .select("id");

    if (error) throw error;

    if (data?.length !== 1) {

        throw new Error(
            "Não foi possível excluir o registro."
        );
    }

    await atualizarAposCadastro();

    avisarB6("Renda excluída com sucesso!");
}

// ==========================================
// 10. CONFIRMAR RECEBIMENTO
// ==========================================

async function marcarComoRecebido(renda) {

    const confirmou = await confirmarB6(

        `Você recebeu ${formatarMoeda(renda.valor)} ` +

        `de ${renda.descricao} hoje?`

    );

    if (!confirmou) return;

    const usuarioId = await obterUsuario();

    const { data, error } = await supabase

        .from("rendas")

        .update({

            status: "recebido",

            data_recebimento: hojeISO()

        })

        .eq("id", renda.id)

        .eq("user_id", usuarioId)

        .eq("status", "previsto")

        .select("id");

    if (error) throw error;

    if (data?.length !== 1) {

        await atualizarAposCadastro();

        throw new Error(
            "Essa previsão não está mais pendente."
        );
    }

    await atualizarAposCadastro();

    avisarB6("Recebimento confirmado com sucesso!");
}

// ==========================================
// 11. MOSTRAR HISTÓRICO
// ==========================================

function mostrarHistorico(rendas) {

    const corpoTabela = $("renda-historico-corpo");

    const recebimentos = rendas.filter(

        renda => renda.status === "recebido"

    );

    corpoTabela.replaceChildren();

    if (recebimentos.length === 0) {

        const linha = document.createElement("tr");

        const coluna = criarElemento(

            "td",

            "Você ainda não registrou nenhum recebimento.",

            "renda-tabela-vazia"

        );

        coluna.colSpan = 5;

        linha.appendChild(coluna);

        corpoTabela.appendChild(linha);

        return;
    }

    recebimentos.forEach(renda => {

        const linha = document.createElement("tr");

        const origem = criarElemento(

            "td",

            renda.descricao

        );

        const tipo = criarElemento(

            "td",

            renda.tipo === "fixa"
                ? "Fixa"
                : "Variável"

        );

        const data = criarElemento(

            "td",

            formatarData(
                renda.data_recebimento || renda.data
            )

        );

        const valor = criarElemento(

            "td",

            formatarMoeda(renda.valor)

        );

        const acoes = document.createElement("td");

        const editar = criarBotao(

            "Editar",

            "renda-botao-editar",

            () => editarRenda(renda)

        );

        const excluir = criarBotao(

            "Excluir",

            "renda-botao-excluir",

            () => excluirRenda(renda)

        );

        acoes.append(editar, excluir);

        linha.append(

            origem,

            tipo,

            data,

            valor,

            acoes

        );

        corpoTabela.appendChild(linha);
    });
}

// ==========================================
// 12. MOSTRAR RECEBIMENTOS PENDENTES
// ==========================================

function mostrarPendentes(rendas) {

    const lista = $("renda-pendentes-lista");

    const vazio = $("renda-pendentes-vazio");

    const pendentes = rendas.filter(

        renda => renda.status === "previsto"

    );

    lista.replaceChildren();

    lista.hidden = pendentes.length === 0;

    vazio.hidden = pendentes.length > 0;

    pendentes.forEach(renda => {

        const item = criarElemento(

            "li",

            "",

            "renda-pendente-item"

        );

        const descricao = criarElemento(

            "strong",

            renda.descricao,

            "renda-pendente-descricao"

        );

        const detalhes = criarElemento(

            "span",

            `${formatarData(renda.data)} • ` +

            `${renda.tipo === "fixa" ? "Fixa" : "Variável"}` +

            `${renda.recorrencia_id ? " • Mensal" : ""}`,

            "renda-pendente-detalhes"

        );

        const valor = criarElemento(

            "span",

            formatarMoeda(renda.valor),

            "renda-pendente-valor"

        );

        const editar = criarBotao(

            "Editar",

            "renda-botao-editar",

            () => editarRenda(renda)

        );

        const excluir = criarBotao(

            "Excluir",

            "renda-botao-excluir",

            () => excluirRenda(renda)

        );

        const receber = criarBotao(

            "Marcar como recebido",

            "renda-botao-receber",

            () => marcarComoRecebido(renda)

        );

        item.append(

            descricao,

            detalhes,

            valor,

            editar,

            excluir,

            receber

        );

        lista.appendChild(item);
    });
}

// ==========================================
// 13. GERAR RENDAS RECORRENTES
// ==========================================

async function gerarRecorrencias() {

    const { error } = await supabase.rpc(

        "gerar_rendas_recorrentes"

    );

    if (error) {

        console.error(

            "Erro ao gerar rendas recorrentes:",

            error

        );
    }

    return error;
}

// ==========================================
// 14. CANCELAR RECORRÊNCIA
// ==========================================

async function cancelarRecorrencia(rendas) {

    const descricao = rendas

        .map(renda => renda.descricao)

        .join(" / ");

    const confirmou = await confirmarB6(

        `Cancelar a recorrência de ${descricao}? ` +

        "As previsões futuras serão excluídas. " +

        "Os recebimentos confirmados e as previsões de hoje " +

        "ou anteriores serão preservados."

    );

    if (!confirmou) return;

    const { error } = await supabase.rpc(

        "cancelar_renda_recorrente",

        {
            p_recorrencia_id: rendas[0].id
        }

    );

    if (error) throw error;

    await atualizarAposCadastro();

    avisarB6("Recorrência cancelada com sucesso!");
}

// ==========================================
// 15. MOSTRAR RECORRÊNCIAS ATIVAS
// ==========================================

async function mostrarRecorrenciasAtivas(
    usuarioId,
    erroGeracao
) {

    const lista = $("renda-recorrencias-lista");

    const mensagem = $("renda-recorrencias-mensagem");

    lista.replaceChildren();

    mensagem.textContent = "";

    try {

        const { data, error } = await supabase

            .from("rendas_recorrentes")

            .select("id, grupo_id, descricao, valor, dia_recebimento")

            .eq("user_id", usuarioId)

            .eq("ativa", true)

            .order("dia_recebimento", {
                ascending: true
            });

        if (error) throw error;

        if (!data?.length) {

            mensagem.textContent = erroGeracao

                ? "Erro na geração mensal: " +
                    erroGeracao.message

                : "Nenhuma renda recorrente ativa.";

            return;
        }

        if (erroGeracao) {

            mensagem.textContent =

                "Erro na geração mensal: " +

                erroGeracao.message;
        }

        // AGRUPAR SALÁRIOS DIVIDIDOS

        const grupos = new Map();

        data.forEach(renda => {

            if (!grupos.has(renda.grupo_id)) {

                grupos.set(renda.grupo_id, []);
            }

            grupos.get(renda.grupo_id).push(renda);
        });

        // MOSTRAR CADA GRUPO

        for (const rendas of grupos.values()) {

            const item = criarElemento(

                "li",

                "",

                "renda-pendente-item"

            );

            const descricao = criarElemento(

                "strong",

                rendas.map(r => r.descricao).join(" / "),

                "renda-pendente-descricao"

            );

            const detalhes = criarElemento(

                "span",

                rendas.map(r =>

                    `Dia ${r.dia_recebimento}: ${formatarMoeda(r.valor)}`

                ).join(" • ") + " • Mensal",

                "renda-pendente-detalhes"

            );

            const valor = criarElemento(

                "span",

                formatarMoeda(somar(rendas)),

                "renda-pendente-valor"

            );

            const cancelar = criarBotao(

                "Cancelar recorrência",

                "renda-botao-excluir",

                () => cancelarRecorrencia(rendas)

            );

            item.append(

                descricao,

                detalhes,

                valor,

                cancelar

            );

            lista.appendChild(item);
        }

    } catch (erro) {

        console.error(

            "Erro ao consultar recorrências:",

            erro

        );

        mensagem.textContent =

            "Não foi possível carregar suas recorrências: " +

            (erro.message || "Erro desconhecido.");
    }
}

// ==========================================
// 16. ATUALIZAR INDICADORES
// ==========================================

function atualizarIndicadores(rendas) {

    const hoje = new Date();

    const mesAtual = hojeISO().slice(0, 7);

    const recebidas = rendas.filter(renda => {

        const data =

            renda.data_recebimento || renda.data;

        return (

            renda.status === "recebido" &&

            data?.slice(0, 7) === mesAtual

        );
    });

    const fixas = recebidas.filter(

        renda => renda.tipo === "fixa"

    );

    const variaveis = recebidas.filter(

        renda => renda.tipo === "variavel"

    );

    const previstas = rendas.filter(

        renda => renda.status === "previsto"

    );

    $("renda-total-recebido").textContent =

        formatarMoeda(somar(recebidas));

    $("renda-total-fixa").textContent =

        formatarMoeda(somar(fixas));

    $("renda-total-variavel").textContent =

        formatarMoeda(somar(variaveis));

    $("renda-total-previsto").textContent =

        formatarMoeda(somar(previstas));

    $("renda-periodo").textContent =

        hoje.toLocaleDateString("pt-BR", {

            month: "long",

            year: "numeric"

        });

    $("renda-estado-previsto").textContent =

        previstas.length > 0

            ? `${previstas.length} recebimento(s) aguardando.`

            : "Nenhuma previsão cadastrada.";
}

// ==========================================
// 17. GRÁFICO DE EVOLUÇÃO
// ==========================================

function mostrarEvolucaoRenda(rendas) {

    const grafico = $("renda-grafico-real");

    const mensagem = $("renda-grafico-mensagem");

    const aviso = $("renda-evolucao-vazio");

    if (!grafico || !mensagem || !aviso) return;

    const hoje = new Date();

    const meses = [];

    // ÚLTIMOS SEIS MESES

    for (let i = 5; i >= 0; i--) {

        const data = new Date(

            hoje.getFullYear(),

            hoje.getMonth() - i,

            1

        );

        meses.push({

            chave:

                `${data.getFullYear()}-` +

                String(data.getMonth() + 1).padStart(2, "0"),

            nome: data.toLocaleDateString("pt-BR", {

                month: "short",

                year: "2-digit"

            }),

            total: 0

        });
    }

    // SOMAR RENDAS CONFIRMADAS

    rendas.forEach(renda => {

        if (renda.status !== "recebido") return;

        const data =

            renda.data_recebimento || renda.data;

        const valor = Math.round(

            Number(renda.valor) * 100

        );

        if (
            !validarData(data || "") ||
            data > hojeISO() ||
            !Number.isFinite(valor) ||
            valor <= 0
        ) return;

        const mes = meses.find(

            item => item.chave === data.slice(0, 7)

        );

        if (mes) {

            mes.total += valor;
        }
    });

    const maior = Math.max(

        ...meses.map(mes => mes.total)

    );

    grafico.replaceChildren();

    grafico.hidden = maior === 0;

    mensagem.hidden = maior > 0;

    aviso.hidden = maior > 0;

    mensagem.textContent =

        "Nenhum recebimento registrado nos últimos seis meses.";

    if (maior === 0) return;

    meses.forEach(mes => {

        const linha = criarElemento(

            "div",

            "",

            "renda-grafico-linha"

        );

        const nome = criarElemento(

            "small",

            mes.nome

        );

        const valor = criarElemento(

            "strong",

            formatarMoeda(mes.total / 100)

        );

        const trilho = criarElemento(

            "div",

            "",

            "renda-grafico-trilho"

        );

        trilho.setAttribute("aria-hidden", "true");

        const barra = criarElemento(

            "div",

            "",

            "renda-grafico-barra"

        );

        barra.style.width =

            `${mes.total / maior * 100}%`;

        trilho.appendChild(barra);

        linha.append(

            nome,

            valor,

            trilho

        );

        grafico.appendChild(linha);
    });
}

// ==========================================
// 18. CARREGAR RENDAS
// ==========================================

async function carregarRendas() {

    const usuarioId = await obterUsuario();

    // GERAR RECEBIMENTOS MENSAIS

    const erroGeracao = await gerarRecorrencias();

    // CONSULTAR RENDAS

    const { data, error } = await supabase

        .from("rendas")

        .select("*")

        .eq("user_id", usuarioId)

        .order("data", {

            ascending: false

        });

    if (error) throw error;

    const rendas = data || [];

    mostrarHistorico(rendas);

    mostrarPendentes(rendas);

    atualizarIndicadores(rendas);

    mostrarEvolucaoRenda(rendas);

    await mostrarRecorrenciasAtivas(

        usuarioId,

        erroGeracao

    );
}

// ==========================================
// 19. ATUALIZAR APÓS CADASTRO
// ==========================================

async function atualizarAposCadastro() {

    try {

        await carregarRendas();

    } catch (erro) {

        console.error(

            "Erro ao atualizar registros:",

            erro

        );

        avisarB6(

            "Operação realizada, mas não foi possível " +

            "atualizar a página. Recarregue antes de tentar novamente."

        );
    }
}

// ==========================================
// 20. INICIALIZAÇÃO
// ==========================================

async function iniciar() {

    try {

        // VALIDAR OS TRÊS CHECKBOXES

        lerRecorrencia(

            $("form-renda-recebida"),

            "recebido-recorrente"

        );

        lerRecorrencia(

            $("form-renda-prevista"),

            "previsto-recorrente"

        );

        lerRecorrencia(

            $("form-renda-dividida"),

            "renda-dividida-recorrente"

        );

        $("recebido-data").max = hojeISO();

        await carregarRendas();

        calcularTotalDividido();

        $("salvar-renda-recebida").disabled = false;

        $("salvar-renda-prevista").disabled = false;

        $("renda-dividida-salvar").disabled = false;

        console.log(

            "Minha Renda — recorrência carregada com sucesso."

        );

    } catch (erro) {

        console.error(

            "Erro ao iniciar Minha Renda:",

            erro

        );

        $("renda-recorrencias-mensagem").textContent =

            "Erro ao iniciar: " +

            (erro.message || "Erro desconhecido.");
    }
}

iniciar();
