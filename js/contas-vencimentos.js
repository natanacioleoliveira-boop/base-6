import { supabase } from "./supabase.js";

// =====================================
// BASE 6 - CONTAS E VENCIMENTOS
// =====================================

const $ = id => document.getElementById(id);

const moeda = valor =>
    Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });

const hoje = new Date();
hoje.setHours(0, 0, 0, 0);

let mesExibido = new Date(
    hoje.getFullYear(),
    hoje.getMonth(),
    1
);

let contas = [];
let usuarioId = null;

// =====================================
// FUNÇÕES AUXILIARES
// =====================================

function converterData(data) {

    const [ano, mes, dia] =
        data.slice(0, 10).split("-").map(Number);

    return new Date(ano, mes - 1, dia);

}

function dataISO(data) {

    const ano = data.getFullYear();

    const mes = String(
        data.getMonth() + 1
    ).padStart(2, "0");

    const dia = String(
        data.getDate()
    ).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;

}

function dataBR(data) {

    return converterData(data)
        .toLocaleDateString("pt-BR");

}

function mesmoMes(data) {

    const d = converterData(data);

    return (
        d.getMonth() === mesExibido.getMonth() &&
        d.getFullYear() === mesExibido.getFullYear()
    );

}

function situacao(conta) {

    if (conta.status === "pago") {
        return "paga";
    }

    return converterData(conta.data) < hoje
        ? "atrasada"
        : "pendente";

}

function somar(lista) {

    return lista.reduce(

        (total, conta) =>
            total + Math.round(
                Number(conta.valor || 0) * 100
            ),

        0

    ) / 100;

}

function mensagem(id, texto, erro = false) {

    const elemento = $(id);

    if (!elemento) return;

    elemento.hidden = false;

    elemento.textContent = texto;

    elemento.style.color =
        erro ? "#a52b23" : "#17643d";

}

// =====================================
// AUTENTICAÇÃO
// =====================================

async function obterUsuario() {

    if (usuarioId) return usuarioId;

    const { data, error } =
        await supabase.auth.getUser();

    if (error || !data?.user) {

        throw new Error(
            "Usuário não autenticado."
        );

    }

    usuarioId = data.user.id;

    return usuarioId;

}

// =====================================
// CARREGAR CONTAS E RECORRÊNCIAS
// =====================================

async function carregarContas() {

    try {

        const user_id = await obterUsuario();

        // GERAR VENCIMENTOS RECORRENTES

        const { error: erroRecorrencia } =
            await supabase.rpc(
                "gerar_contas_recorrentes"
            );

        if (erroRecorrencia) {
            throw erroRecorrencia;
        }

        // BUSCAR GASTOS DO USUÁRIO

        const { data, error } = await supabase

            .from("gastos")

            .select(`
                id,
                user_id,
                descricao,
                categoria,
                tipo,
                valor,
                data,
                status,
                data_pagamento,
                compra_parcelada_id,
                recorrencia_id,
                recorrencia_mes,
                contas_recorrentes(ativa)
            `)

            .eq("user_id", user_id)

            .order("data", {
                ascending: true
            });

        if (error) throw error;

        contas = data || [];

        atualizarResumo();

        montarCalendario();

        mostrarProximas();

        mostrarSituacoes();

    } catch (erro) {

        console.error(
            "Erro ao carregar contas:",
            erro
        );

        mensagem(

            "cv-mensagem-cadastro",

            "Não foi possível carregar suas contas.",

            true

        );

    }

}

// =====================================
// ATUALIZAR RESUMO DO MÊS
// =====================================

function atualizarResumo() {

    const periodo =
        mesExibido.toLocaleDateString("pt-BR", {

            month: "long",
            year: "numeric"

        });

    $("cv-periodo-resumo").textContent =
        periodo;

    const contasMes = contas.filter(
        conta => mesmoMes(conta.data)
    );

    const pendentes = contasMes.filter(

        conta => conta.status === "previsto"

    );

    const pagas = contasMes.filter(

        conta => conta.status === "pago"

    );

    const limite = new Date(hoje);

    limite.setDate(
        limite.getDate() + 7
    );

    const proximas = contas.filter(conta => {

        if (conta.status !== "previsto") {
            return false;
        }

        const vencimento =
            converterData(conta.data);

        return (
            vencimento >= hoje &&
            vencimento <= limite
        );

    });

    $("cv-total-pendente").textContent =
        moeda(somar(pendentes));

    $("cv-total-pago").textContent =
        moeda(somar(pagas));

    $("cv-quantidade-proximas").textContent =
        proximas.length;

}

// =====================================
// MONTAR CALENDÁRIO
// =====================================

function montarCalendario() {

    const corpo = $("cv-calendario-dias");

    corpo.replaceChildren();

    const ano = mesExibido.getFullYear();

    const mes = mesExibido.getMonth();

    const titulo = mesExibido
        .toLocaleDateString("pt-BR", {

            month: "long",
            year: "numeric"

        });

    $("cv-mes-titulo").textContent =
        titulo;

    const tabela = document.querySelector(
        ".cv-calendario-tabela"
    );

    if (tabela) {

        tabela.setAttribute(
            "aria-label",
            `Calendário de ${titulo}`
        );

    }

    const primeiroDia =
        new Date(ano, mes, 1).getDay();

    const quantidadeDias =
        new Date(ano, mes + 1, 0).getDate();

    let dia = 1;

    for (
        let semana = 0;
        semana < 6 && dia <= quantidadeDias;
        semana++
    ) {

        const linha =
            document.createElement("tr");

        for (
            let coluna = 0;
            coluna < 7;
            coluna++
        ) {

            const celula =
                document.createElement("td");

            if (

                (semana === 0 &&
                    coluna < primeiroDia) ||

                dia > quantidadeDias

            ) {

                celula.className =
                    "cv-dia-vazio";

                linha.appendChild(celula);

                continue;

            }

            const data = dataISO(
                new Date(ano, mes, dia)
            );

            const contasDia = contas.filter(

                conta => conta.data === data

            );

            const botao =
                document.createElement("button");

            botao.type = "button";

            botao.className = "cv-dia-botao";

            botao.textContent = dia;

            botao.setAttribute(

                "aria-label",

                `${dataBR(data)}: ` +
                `${contasDia.length} conta(s)`

            );

            // MARCAR DIA ATUAL

            if (data === dataISO(hoje)) {

                celula.classList.add(
                    "cv-dia-atual"
                );

                botao.setAttribute(
                    "aria-current",
                    "date"
                );

            }

            // MARCAR CONTAS NO CALENDÁRIO

            if (contasDia.length > 0) {

                const estados =
                    contasDia.map(situacao);

                if (estados.includes("atrasada")) {

                    botao.classList.add(
                        "cv-dia-atrasado"
                    );

                    celula.classList.add(
                        "cv-dia-com-atraso"
                    );

                } else if (
                    estados.includes("pendente")
                ) {

                    botao.classList.add(
                        "cv-dia-pendente"
                    );

                    celula.classList.add(
                        "cv-dia-com-pendencia"
                    );

                } else {

                    botao.classList.add(
                        "cv-dia-pago"
                    );

                    celula.classList.add(
                        "cv-dia-com-pagamento"
                    );

                }

            }

            botao.addEventListener(

                "click",

                () => mostrarDia(data)

            );

            celula.appendChild(botao);

            linha.appendChild(celula);

            dia++;

        }

        corpo.appendChild(linha);

    }

    $("cv-dia-detalhes").hidden = true;

}

// =====================================
// CRIAR CARD DE UMA CONTA
// =====================================

function criarItem(conta) {

    const modelo =
        $("cv-modelo-item-conta");

    const item =
        modelo.content.firstElementChild
            .cloneNode(true);

    const estado = situacao(conta);

    item.querySelector(

        ".cv-item-nome"

    ).textContent = conta.descricao;

    item.querySelector(

        ".cv-item-vencimento"

    ).textContent =
        `Vencimento: ${dataBR(conta.data)}`;

    item.querySelector(

        ".cv-item-situacao"

    ).textContent =

        estado === "atrasada"

            ? "Vencida"

            : estado === "paga"

                ? "Paga"

                : "Pendente";

    item.querySelector(

        ".cv-item-valor"

    ).textContent = moeda(conta.valor);

    const confirmar = item.querySelector(
        ".cv-item-confirmar"
    );

    const editar = item.querySelector(
        ".cv-item-editar"
    );

    // CONFIRMAR PAGAMENTO

    if (estado === "paga") {

        confirmar.remove();

    } else {

        confirmar.addEventListener(

            "click",

            () => abrirPagamento(conta)

        );

    }

    // EDITAR SOMENTE CONTAS PENDENTES
    // PARCELAMENTOS CONTINUAM EM MEUS GASTOS

    if (

        conta.compra_parcelada_id ||

        estado === "paga"

    ) {

        editar.remove();

    } else {

        editar.addEventListener(

            "click",

            () => editarConta(conta)

        );

    }

    // IDENTIFICAR CONTAS RECORRENTES

    if (conta.recorrencia_id) {

        const ativa =
            conta.contas_recorrentes?.ativa === true;

        const informacao =
            document.createElement("span");

        informacao.className =
            "cv-recorrencia-info";

        informacao.textContent = ativa

            ? "↻ Conta recorrente mensal"

            : "Recorrência encerrada";

        item.appendChild(informacao);

        // CANCELAR RECORRÊNCIA

        if (ativa) {

            const cancelar =
                document.createElement("button");

            cancelar.type = "button";

            cancelar.className =
                "cv-cancelar-recorrencia";

            cancelar.textContent =
                "Cancelar recorrência";

            cancelar.addEventListener(

                "click",

                () => abrirCancelamento(conta)

            );

            item.appendChild(cancelar);

        }

    }

    return item;

}

// =====================================
// PREENCHER LISTAS
// =====================================

function preencherLista(
    idLista,
    idVazio,
    registros
) {

    const lista = $(idLista);

    const vazio = $(idVazio);

    lista.replaceChildren();

    if (registros.length === 0) {

        lista.hidden = true;

        vazio.hidden = false;

        return;

    }

    registros.forEach(conta => {

        lista.appendChild(
            criarItem(conta)
        );

    });

    lista.hidden = false;

    vazio.hidden = true;

}

// =====================================
// MOSTRAR SITUAÇÕES
// =====================================

function mostrarSituacoes() {

    const mes = contas.filter(

        conta => mesmoMes(conta.data)

    );

    preencherLista(

        "cv-lista-pendentes",

        "cv-pendentes-vazio",

        mes.filter(
            conta => situacao(conta) === "pendente"
        )

    );

    preencherLista(

        "cv-lista-atrasadas",

        "cv-atrasadas-vazio",

        mes.filter(
            conta => situacao(conta) === "atrasada"
        )

    );

    preencherLista(

        "cv-lista-pagas",

        "cv-pagas-vazio",

        mes.filter(
            conta => situacao(conta) === "paga"
        )

    );

}

// =====================================
// PRÓXIMOS VENCIMENTOS
// =====================================

function mostrarProximas() {

    const limite = new Date(hoje);

    limite.setDate(
        limite.getDate() + 7
    );

    const proximas = contas.filter(conta => {

        const data =
            converterData(conta.data);

        return (

            conta.status === "previsto" &&

            data >= hoje &&

            data <= limite

        );

    });

    preencherLista(

        "cv-lista-proximas",

        "cv-proximas-vazio",

        proximas

    );

}

// =====================================
// MOSTRAR CONTAS DE UM DIA
// =====================================

function mostrarDia(data) {

    const registros = contas.filter(

        conta => conta.data === data

    );

    $("cv-dia-detalhes-titulo").textContent =

        `Contas de ${dataBR(data)}`;

    const lista =
        $("cv-dia-detalhes-lista");

    lista.replaceChildren();

    if (registros.length === 0) {

        const item =
            document.createElement("li");

        item.textContent =
            "Nenhuma conta nesta data.";

        lista.appendChild(item);

    } else {

        registros.forEach(conta => {

            lista.appendChild(
                criarItem(conta)
            );

        });

    }

    $("cv-dia-detalhes").hidden = false;

}

// =====================================
// CADASTRAR CONTA
// =====================================

async function cadastrarConta(event) {

    event.preventDefault();

    const descricao =
        $("cv-conta-nome").value.trim();

    const valor =
        Number($("cv-conta-valor").value);

    const data =
        $("cv-conta-vencimento").value;

    const categoria =
        $("cv-conta-categoria").value;

    const tipo =
        $("cv-conta-tipo").value;

    const recorrencia =
        $("cv-conta-recorrencia").value;

    // VALIDAR CAMPOS

    if (

        !descricao ||

        !Number.isFinite(valor) ||

        valor <= 0 ||

        !data ||

        !categoria ||

        !tipo ||

        !["unica", "mensal"].includes(recorrencia)

    ) {

        mensagem(

            "cv-mensagem-cadastro",

            "Confira todos os campos.",

            true

        );

        return;

    }

    const botao =
        $("cv-salvar-conta");

    if (botao.disabled) return;

    botao.disabled = true;

    try {

        const user_id = await obterUsuario();

        // =================================
        // CONTA RECORRENTE MENSAL
        // =================================

        if (recorrencia === "mensal") {

            const { error } = await supabase.rpc(

                "criar_conta_recorrente",

                {

                    p_descricao: descricao,

                    p_valor: valor,

                    p_data: data,

                    p_categoria: categoria,

                    p_tipo: tipo

                }

            );

            if (error) throw error;

        // =================================
        // CONTA ÚNICA
        // =================================

        } else {

            const { error } = await supabase

                .from("gastos")

                .insert({

                    user_id,

                    descricao,

                    valor,

                    data,

                    categoria,

                    tipo,

                    status: "previsto",

                    data_pagamento: null

                });

            if (error) throw error;

        }

        // LIMPAR FORMULÁRIO

        $("cv-form-cadastro").reset();

        // EXIBIR O MÊS DA CONTA CADASTRADA

        const vencimento = converterData(data);

        mesExibido = new Date(

            vencimento.getFullYear(),

            vencimento.getMonth(),

            1

        );

        mensagem(

            "cv-mensagem-cadastro",

            recorrencia === "mensal"

                ? "Conta mensal cadastrada com sucesso!"

                : "Conta cadastrada com sucesso!"

        );

        await carregarContas();

    } catch (erro) {

        console.error(
            "Erro ao cadastrar conta:",
            erro
        );

        mensagem(

            "cv-mensagem-cadastro",

            "Não foi possível cadastrar a conta.",

            true

        );

    } finally {

        botao.disabled = false;

    }

}

// =====================================
// ABRIR MODAL DE PAGAMENTO
// =====================================

function abrirPagamento(conta) {

    $("cv-pagamento-conta-id").value =
        conta.id;

    $("cv-pagamento-valor").value =
        Number(conta.valor);

    $("cv-pagamento-data").value =
        dataISO(hoje);

    $("cv-pagamento-data").max =
        dataISO(hoje);

    $("cv-conta-selecionada").textContent =

        `${conta.descricao} — ${moeda(conta.valor)}`;

    $("cv-mensagem-pagamento").hidden = true;

    $("cv-dialogo-pagamento").showModal();

}

// =====================================
// CONFIRMAR PAGAMENTO
// =====================================

async function confirmarPagamento(event) {

    event.preventDefault();

    const id =
        $("cv-pagamento-conta-id").value;

    const valor = Number(

        $("cv-pagamento-valor").value

    );

    const data_pagamento =

        $("cv-pagamento-data").value;

    if (

        !id ||

        !Number.isFinite(valor) ||

        valor <= 0 ||

        !data_pagamento ||

        data_pagamento > dataISO(hoje)

    ) {

        mensagem(

            "cv-mensagem-pagamento",

            "Informe um valor e uma data de pagamento válidos.",

            true

        );

        return;

    }

    const botao =
        $("cv-confirmar-pagamento");

    if (botao.disabled) return;

    botao.disabled = true;

    try {

        const user_id = await obterUsuario();

        // ATUALIZAR APENAS O VENCIMENTO SELECIONADO

        const { data, error } = await supabase

            .from("gastos")

            .update({

                status: "pago",

                valor,

                data_pagamento

            })

            .eq("id", id)

            .eq("user_id", user_id)

            .eq("status", "previsto")

            .select("id");

        if (error) throw error;

        if (!data?.length) {

            throw new Error(

                "Esta conta já foi alterada ou não foi encontrada."

            );

        }

        $("cv-dialogo-pagamento").close();

        mensagem(

            "cv-mensagem-cadastro",

            "Pagamento confirmado com sucesso!"

        );

        await carregarContas();

    } catch (erro) {

        console.error(

            "Erro ao confirmar pagamento:",

            erro

        );

        mensagem(

            "cv-mensagem-pagamento",

            erro.message ||
            "Não foi possível confirmar o pagamento.",

            true

        );

    } finally {

        botao.disabled = false;

    }

}

// =====================================
// CRIAR MODAL DE EDIÇÃO
// =====================================

// O formulário é criado pelo JavaScript.
// Não precisamos acrescentar outro HTML.

function criarModalEdicao() {

    if ($("cv-dialogo-edicao")) return;

    const dialogo =
        document.createElement("dialog");

    dialogo.id = "cv-dialogo-edicao";

    dialogo.className =
        "cv-modal-recorrencia";

    dialogo.setAttribute(

        "aria-labelledby",

        "cv-titulo-edicao"

    );

    dialogo.innerHTML = `

        <form id="cv-form-edicao">

            <h2 id="cv-titulo-edicao">
                Editar conta
            </h2>

            <p id="cv-edicao-aviso">
                Altere os dados deste vencimento.
            </p>

            <input
                type="hidden"
                id="cv-edicao-id">

            <div class="cv-campo">

                <label for="cv-edicao-nome">
                    Nome da conta
                </label>

                <input
                    type="text"
                    id="cv-edicao-nome"
                    maxlength="100"
                    required>

            </div>

            <div class="cv-campo"
                style="margin-top: 15px">

                <label for="cv-edicao-valor">
                    Valor (R$)
                </label>

                <input
                    type="number"
                    id="cv-edicao-valor"
                    min="0.01"
                    step="0.01"
                    required>

            </div>

            <div class="cv-campo"
                style="margin-top: 15px">

                <label for="cv-edicao-data">
                    Vencimento
                </label>

                <input
                    type="date"
                    id="cv-edicao-data"
                    required>

            </div>

            <p
                id="cv-mensagem-edicao"
                role="status"
                aria-live="polite"
                hidden>
            </p>

            <div class="cv-modal-acoes">

                <button
                    type="button"
                    id="cv-cancelar-edicao">

                    Voltar

                </button>

                <button
                    type="submit"
                    class="cv-botao-salvar"
                    id="cv-salvar-edicao">

                    Salvar alterações

                </button>

            </div>

        </form>

    `;

    document.body.appendChild(dialogo);

    $("cv-form-edicao").addEventListener(

        "submit",

        salvarEdicao

    );

    $("cv-cancelar-edicao").addEventListener(

        "click",

        () => dialogo.close()

    );

}

// =====================================
// ABRIR MODAL DE EDIÇÃO
// =====================================

function editarConta(conta) {

    criarModalEdicao();

    $("cv-edicao-id").value =
        conta.id;

    $("cv-edicao-nome").value =
        conta.descricao;

    $("cv-edicao-valor").value =
        Number(conta.valor);

    $("cv-edicao-data").value =
        conta.data;

    $("cv-edicao-aviso").textContent =

        conta.recorrencia_id

            ? "As alterações serão aplicadas apenas " +
              "neste vencimento. Os demais meses " +
              "continuarão iguais."

            : "Altere os dados desta conta.";

    $("cv-mensagem-edicao").hidden = true;

    $("cv-dialogo-edicao").showModal();

}

// =====================================
// SALVAR EDIÇÃO
// =====================================

async function salvarEdicao(event) {

    event.preventDefault();

    const id =
        $("cv-edicao-id").value;

    const descricao =
        $("cv-edicao-nome").value.trim();

    const valor =
        Number($("cv-edicao-valor").value);

    const data =
        $("cv-edicao-data").value;

    if (

        !id ||

        !descricao ||

        !Number.isFinite(valor) ||

        valor <= 0 ||

        !data

    ) {

        mensagem(

            "cv-mensagem-edicao",

            "Confira todos os campos.",

            true

        );

        return;

    }

    const conta = contas.find(

        registro => String(registro.id) === id

    );

    if (!conta || conta.status !== "previsto") {

        mensagem(

            "cv-mensagem-edicao",

            "Esta conta não pode mais ser editada.",

            true

        );

        return;

    }

    // IMPEDIR QUE A CONTA RECORRENTE
    // SEJA TRANSFERIDA PARA OUTRO MÊS

    if (

        conta.recorrencia_id &&

        conta.recorrencia_mes &&

        data.slice(0, 7) !==
            conta.recorrencia_mes.slice(0, 7)

    ) {

        mensagem(

            "cv-mensagem-edicao",

            "O vencimento desta conta recorrente " +
            "deve permanecer no mês correspondente.",

            true

        );

        return;

    }

    const botao = $("cv-salvar-edicao");

    if (botao.disabled) return;

    botao.disabled = true;

    try {

        const user_id = await obterUsuario();

        const {

            data: atualizadas,

            error

        } = await supabase

            .from("gastos")

            .update({

                descricao,

                valor,

                data

            })

            .eq("id", id)

            .eq("user_id", user_id)

            .eq("status", "previsto")

            .select("id");

        if (error) throw error;

        if (!atualizadas?.length) {

            throw new Error(

                "A conta não foi encontrada ou já foi alterada."

            );

        }

        $("cv-dialogo-edicao").close();

        mensagem(

            "cv-mensagem-cadastro",

            "Conta atualizada com sucesso!"

        );

        await carregarContas();

    } catch (erro) {

        console.error(

            "Erro ao editar conta:",

            erro

        );

        mensagem(

            "cv-mensagem-edicao",

            "Não foi possível editar a conta.",

            true

        );

    } finally {

        botao.disabled = false;

    }

}

// =====================================
// ABRIR MODAL DE CANCELAMENTO
// =====================================

function abrirCancelamento(conta) {

    const dialogo =
        $("cv-dialogo-recorrencia");

    if (!dialogo) {

        mensagem(

            "cv-mensagem-cadastro",

            "O formulário de cancelamento não foi encontrado.",

            true

        );

        return;

    }

    $("cv-recorrencia-id").value =
        conta.recorrencia_id;

    $("cv-recorrencia-selecionada").textContent =

        `${conta.descricao} — ${moeda(conta.valor)}`;

    $("cv-mensagem-recorrencia").hidden = true;

    dialogo.showModal();

}

// =====================================
// CANCELAR RECORRÊNCIA
// =====================================

async function cancelarRecorrencia(event) {

    event.preventDefault();

    const id =
        $("cv-recorrencia-id").value;

    const botao =
        $("cv-confirmar-recorrencia");

    if (!id || botao.disabled) return;

    botao.disabled = true;

    try {

        const { error } = await supabase.rpc(

            "cancelar_conta_recorrente",

            {

                p_recorrencia_id: id

            }

        );

        if (error) throw error;

        $("cv-dialogo-recorrencia").close();

        mensagem(

            "cv-mensagem-cadastro",

            "Recorrência cancelada com sucesso."

        );

        await carregarContas();

    } catch (erro) {

        console.error(

            "Erro ao cancelar recorrência:",

            erro

        );

        mensagem(

            "cv-mensagem-recorrencia",

            "Não foi possível cancelar a recorrência.",

            true

        );

    } finally {

        botao.disabled = false;

    }

}

// =====================================
// NAVEGAÇÃO ENTRE MESES
// =====================================

function alterarMes(quantidade) {

    mesExibido = new Date(

        mesExibido.getFullYear(),

        mesExibido.getMonth() + quantidade,

        1

    );

    atualizarResumo();

    montarCalendario();

    mostrarSituacoes();

    mostrarProximas();

}

// =====================================
// EVENTOS DOS FORMULÁRIOS
// =====================================

$("cv-form-cadastro").addEventListener(

    "submit",

    cadastrarConta

);

$("cv-form-pagamento").addEventListener(

    "submit",

    confirmarPagamento

);

$("cv-cancelar-pagamento").addEventListener(

    "click",

    () => {

        $("cv-dialogo-pagamento").close();

    }

);

// =====================================
// EVENTOS DO CALENDÁRIO
// =====================================

$("cv-mes-anterior").addEventListener(

    "click",

    () => alterarMes(-1)

);

$("cv-proximo-mes").addEventListener(

    "click",

    () => alterarMes(1)

);

// =====================================
// EVENTOS DO CANCELAMENTO
// =====================================

$("cv-form-cancelar-recorrencia")
    ?.addEventListener(

        "submit",

        cancelarRecorrencia

    );

$("cv-voltar-recorrencia")
    ?.addEventListener(

        "click",

        () => {

            $("cv-dialogo-recorrencia").close();

        }

    );

// =====================================
// HABILITAR CONTROLES
// =====================================

$("cv-salvar-conta").disabled = false;

$("cv-confirmar-pagamento").disabled = false;

$("cv-mes-anterior").disabled = false;

$("cv-proximo-mes").disabled = false;

// =====================================
// HABILITAR RECORRÊNCIA MENSAL
// =====================================

const opcaoMensal = $(

    "cv-conta-recorrencia"

).querySelector('option[value="mensal"]');

if (opcaoMensal) {

    opcaoMensal.disabled = false;

    opcaoMensal.textContent =
        "Sim, todos os meses";

}

// =====================================
// INICIALIZAÇÃO
// =====================================

criarModalEdicao();

carregarContas();