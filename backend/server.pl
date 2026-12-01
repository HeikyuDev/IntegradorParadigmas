% ====================================================================
% SERVIDOR HTTP
% Expone la base de conocimiento como API JSON y sirve el frontend.
%
%   GET  /api/models   -> lista de modelos con accuracy y parametros
%   POST /api/predict  -> clasifica una medicion con el modelo indicado
%
% Uso: swipl backend/server.pl   (abre http://localhost:8080)
% ====================================================================

:- encoding(utf8).

:- use_module(library(http/thread_httpd)).
:- use_module(library(http/http_dispatch)).
:- use_module(library(http/http_json)).
:- use_module(library(http/http_files)).
:- use_module(library(apply)).
:- use_module(knowledge_base).

% Alias "frontend" -> carpeta ../frontend relativa a este archivo
:- prolog_load_context(directory, Dir),
   directory_file_path(Dir, '../frontend', Rel),
   absolute_file_name(Rel, Abs),
   asserta(user:file_search_path(frontend, Abs)).

:- http_handler(root(api/models),  handle_models,  [method(get)]).
:- http_handler(root(api/predict), handle_predict, [method(post)]).
:- http_handler(root(.), http_reply_from_files(frontend(.), []), [prefix]).

puerto(8080).

iniciar_servidor :-
    puerto(P),
    http_server(http_dispatch, [port(P)]),
    format("~nServidor activo en http://localhost:~w~n", [P]),
    format("Detener con: ?- detener_servidor.~n~n").

detener_servidor :-
    puerto(P),
    http_stop_server(P, []).

:- initialization(iniciar_servidor).

% --------------------------------------------------------------------
% GET /api/models
% --------------------------------------------------------------------
handle_models(_Request) :-
    findall(Json, modelo_json(_, Json), Modelos),
    reply_json_dict(_{models: Modelos}).

modelo_json(Id, _{id: Id, name: Nombre, accuracy: Acc,
                 params: Params, rules: Reglas}) :-
    modelo(Id, Nombre, Acc),
    findall(K-V, modelo_param(Id, K, V), Pares),
    dict_pairs(Params, _, Pares),
    findall(_{number: N, description: D}, regla(Id, N, D), Reglas).

% --------------------------------------------------------------------
% POST /api/predict
% Body: {"model": "...", "hardness": n, "solids": n,
%        "sulfate": n, "organic_carbon": n}
% --------------------------------------------------------------------
handle_predict(Request) :-
    catch(http_read_json_dict(Request, In), _, fail),
    !,
    procesar_prediccion(In).
handle_predict(_) :-
    responder_error(400, 'El cuerpo debe ser JSON válido').

procesar_prediccion(In) :-
    \+ campos_validos(In),
    !,
    responder_error(400, 'Se requieren model, hardness, solids, sulfate y organic_carbon (números ≥ 0)').
procesar_prediccion(In) :-
    atom_string(Id, In.model),
    \+ modelo(Id, _, _),
    !,
    responder_error(404, 'El modelo solicitado no existe').
procesar_prediccion(In) :-
    atom_string(Id, In.model),
    modelo(Id, Nombre, Acc),
    clasificar(Id, In.hardness, In.solids, In.sulfate, In.organic_carbon,
               Resultado, Nro, Desc),
    ( Resultado == potable -> Potable = true ; Potable = false ),
    reply_json_dict(_{
        potable: Potable,
        result: Resultado,
        rule: _{number: Nro, description: Desc},
        model: _{id: Id, name: Nombre, accuracy: Acc}
    }).

campos_validos(In) :-
    is_dict(In),
    get_dict(model, In, M), string(M),
    maplist(numero_no_negativo(In), [hardness, solids, sulfate, organic_carbon]).

numero_no_negativo(In, Clave) :-
    get_dict(Clave, In, V),
    number(V),
    V >= 0.

responder_error(Status, Mensaje) :-
    reply_json_dict(_{error: Mensaje}, [status(Status)]).
