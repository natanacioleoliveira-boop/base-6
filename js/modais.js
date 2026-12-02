// ==========================================
// BASE 6 — SISTEMA GLOBAL DE MODAIS
// ==========================================


// ==========================================
// 1. CARREGAR CSS AUTOMATICAMENTE
// ==========================================

if (!document.getElementById("b6-modais-css")) {

    const link = document.createElement("link");

    link.id = "b6-modais-css";

    link.rel = "stylesheet";

    link.href = new URL(
        "../css/modais.css",
        import.meta.url
    ).href;

    document.head.appendChild(link);

}


// ==========================================
// 2. FUNÇÕES AUXILIARES
// ==========================================

function criar(tag, classe = "", texto = "") {

    const elemento = document.createElement(tag);

    elemento.className = classe;

    elemento.textContent = texto;

    return elemento;

}


function mensagemSucesso(texto) {

    return /com sucesso[!.]?$|^Pagamento registrado!$|^Gasto atualizado!$|^Gasto excluído!$/i
        .test(String(texto).trim());

}


// ==========================================
// 3. NOTIFICAÇÕES PERSONALIZADAS
// ==========================================

export function avisarB6(mensagem) {

    const texto = String(mensagem);

    const sucesso = mensagemSucesso(texto);


    // CRIAR ÁREA DE NOTIFICAÇÕES

    let area = document.getElementById(
        "b6-notificacoes"
    );

    if (!area) {

        area = criar(
            "div",
            "b6-notificacoes"
        );

        area.id = "b6-notificacoes";

        document.body.appendChild(area);

    }


    // CRIAR NOTIFICAÇÃO

    const notificacao = criar(

        "div",

        sucesso
            ? "b6-notificacao"
            : "b6-notificacao b6-notificacao-aviso"

    );


    const conteudo = criar(
        "div",
        "b6-notificacao-conteudo"
    );

    conteudo.setAttribute(
        "role",
        sucesso ? "status" : "alert"
    );


    const titulo = criar(

        "strong",

        "b6-notificacao-titulo",

        sucesso ? "Tudo certo!" : "Atenção"

    );


    const descricao = criar(

        "p",

        "b6-notificacao-texto",

        texto

    );


    // BOTÃO DE FECHAR

    const fechar = criar(

        "button",

        "b6-notificacao-fechar",

        "×"

    );

    fechar.type = "button";

    fechar.setAttribute(
        "aria-label",
        "Fechar notificação"
    );

    fechar.addEventListener("click", () => {

        notificacao.remove();

    });


    conteudo.append(titulo, descricao);

    notificacao.append(conteudo, fechar);

    area.appendChild(notificacao);


    // OCULTAR MENSAGENS DE SUCESSO

    if (sucesso) {

        setTimeout(() => {

            notificacao.remove();

        }, 4000);

    }

}


// ==========================================
// 4. FILA DE MODAIS
// ==========================================

let filaModais = Promise.resolve();

function enfileirar(acao) {

    const resultado = filaModais.then(acao);

    filaModais = resultado.catch(() => {});

    return resultado;

}


// ==========================================
// 5. CRIAR JANELA PERSONALIZADA
// ==========================================

function abrirModal({

    tipo,

    mensagem,

    valorInicial = ""

}) {

    return new Promise(resolve => {

        const texto = String(mensagem);

        const edicao = tipo === "edicao";

        const exclusao = !edicao &&
            /excluir|exclusão|apagar|remover/i.test(texto);


        // JANELA

        const modal = criar(
            "dialog",
            "b6-modal"
        );

        modal.setAttribute(
            "aria-labelledby",
            "b6-modal-titulo"
        );

        modal.setAttribute(
            "aria-describedby",
            "b6-modal-mensagem"
        );


        // FORMULÁRIO

        const formulario = criar(
            "form",
            "b6-modal-formulario"
        );


        // IDENTIDADE BASE 6

        const identidade = criar(

            "span",

            "b6-modal-identidade",

            "BASE 6"

        );


        // TÍTULO

        const titulo = criar(

            "h2",

            "b6-modal-titulo",

            edicao

                ? "Editar informação"

                : exclusao

                    ? "Confirmar exclusão"

                    : "Confirmar operação"

        );

        titulo.id = "b6-modal-titulo";


        // MENSAGEM

        const descricao = criar(

            "p",

            "b6-modal-mensagem",

            texto

        );

        descricao.id = "b6-modal-mensagem";


        formulario.append(

            identidade,

            titulo,

            descricao

        );


        // CAMPO DE EDIÇÃO

        let campo = null;

        if (edicao) {

            campo = criar(

                "input",

                "b6-modal-input"

            );

            campo.type = "text";

            campo.value = String(
                valorInicial ?? ""
            );

            campo.autofocus = true;

            campo.setAttribute(

                "aria-labelledby",

                "b6-modal-mensagem"

            );

            formulario.appendChild(campo);

        }


        // ÁREA DE BOTÕES

        const acoes = criar(

            "div",

            "b6-modal-acoes"

        );


        // CANCELAR

        const cancelar = criar(

            "button",

            "b6-modal-botao b6-modal-cancelar",

            "Cancelar"

        );

        cancelar.type = "button";

        if (!edicao) {

            cancelar.autofocus = true;

        }


        // CONFIRMAR

        const confirmar = criar(

            "button",

            exclusao

                ? "b6-modal-botao b6-modal-excluir"

                : "b6-modal-botao b6-modal-confirmar",

            edicao

                ? "Continuar"

                : exclusao

                    ? "Excluir"

                    : "Confirmar"

        );

        confirmar.type = "submit";


        acoes.append(

            cancelar,

            confirmar

        );

        formulario.appendChild(acoes);

        modal.appendChild(formulario);

        document.body.appendChild(modal);


        // RESULTADO PADRÃO

        let resultado = edicao ? null : false;


        // CANCELAR OPERAÇÃO

        cancelar.addEventListener("click", () => {

            modal.close();

        });


        // CONFIRMAR OPERAÇÃO

        formulario.addEventListener("submit", event => {

            event.preventDefault();

            resultado = edicao

                ? campo.value

                : true;

            modal.close();

        });


        // FINALIZAR MODAL

        modal.addEventListener("close", () => {

            modal.remove();

            resolve(resultado);

        }, { once: true });


        // ABRIR JANELA

        try {

            modal.showModal();

            if (campo) {

                campo.focus();

                campo.select();

            }

        } catch (erro) {

            modal.remove();

            // COMPATIBILIDADE COM NAVEGADORES ANTIGOS

            resolve(

                edicao

                    ? window.prompt(texto, valorInicial)

                    : window.confirm(texto)

            );

        }

    });

}


// ==========================================
// 6. CONFIRMAÇÕES
// ==========================================

export function confirmarB6(mensagem) {

    return enfileirar(() => abrirModal({

        tipo: "confirmacao",

        mensagem

    }));

}


// ==========================================
// 7. EDIÇÃO DE INFORMAÇÕES
// ==========================================

export function perguntarB6(mensagem, valorInicial = "") {

    return enfileirar(() => abrirModal({

        tipo: "edicao",

        mensagem,

        valorInicial

    }));

}


// ==========================================
// 8. OCULTAR MENSAGENS DOS FORMULÁRIOS
// ==========================================

const seletorMensagens = [

    ".mensagem-formulario",

    ".metas-mensagem-formulario",

    ".cv-mensagem-formulario",

    "#cv-mensagem-recorrencia"

].join(",");


const temporizadores = new WeakMap();


function verificarMensagem(elemento) {

    if (!(elemento instanceof Element)) return;


    const mensagem = elemento.closest(
        seletorMensagens
    );

    if (!mensagem) return;


    // CANCELAR TEMPORIZADOR ANTERIOR

    clearTimeout(

        temporizadores.get(mensagem)

    );


    const texto = mensagem.textContent.trim();


    // NÃO OCULTAR ERROS

    if (

        mensagem.hidden ||

        mensagem.classList.contains("erro") ||

        !mensagemSucesso(texto)

    ) return;


    // OCULTAR SUCESSO APÓS 4 SEGUNDOS

    const timer = setTimeout(() => {

        if (mensagem.textContent.trim() === texto) {

            mensagem.hidden = true;

            mensagem.textContent = "";

        }

    }, 4000);


    temporizadores.set(

        mensagem,

        timer

    );

}


// OBSERVAR MENSAGENS DA PÁGINA

const observador = new MutationObserver(alteracoes => {

    for (const alteracao of alteracoes) {

        const elemento =

            alteracao.target instanceof Element

                ? alteracao.target

                : alteracao.target.parentElement;

        verificarMensagem(elemento);

    }

});


observador.observe(document.body, {

    subtree: true,

    childList: true,

    characterData: true,

    attributes: true,

    attributeFilter: ["hidden", "class"]

});


document.querySelectorAll(
    seletorMensagens
).forEach(verificarMensagem);