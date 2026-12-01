% ====================================================================
% BASE DE CONOCIMIENTO
% Modelos (arboles de decision exportados de RapidMiner) y sus reglas.
% ====================================================================

:- encoding(utf8).

:- module(knowledge_base, [
    modelo/3,
    modelo_param/3,
    regla/3,
    clasificar/8
]).

% --------------------------------------------------------------------
% Modelos registrados
% modelo(+Id, -Nombre, -Accuracy)
% --------------------------------------------------------------------
modelo(arbol_gain_ratio, 'Árbol de decisión (Gain Ratio)', 62.02).

% modelo_param(+Id, -Clave, -Valor): hiperparametros del entrenamiento
modelo_param(arbol_gain_ratio, criterio, 'Gain Ratio').
modelo_param(arbol_gain_ratio, profundidad_maxima, 10).
modelo_param(arbol_gain_ratio, poda, 'Sí').
modelo_param(arbol_gain_ratio, division, '70% entrenamiento / 30% prueba (estratificada)').

% --------------------------------------------------------------------
% Descripcion de reglas
% regla(+Modelo, -Nro, -Descripcion)
% --------------------------------------------------------------------
regla(arbol_gain_ratio, 1, 'Hardness > 306.245').
regla(arbol_gain_ratio, 2, '97.867 < Hardness ≤ 306.245 y Solids ≤ 1952.435').
regla(arbol_gain_ratio, 3, '97.867 < Hardness ≤ 306.245, Solids > 1952.435 y Sulfate ≤ 196.553').
regla(arbol_gain_ratio, 4, '97.867 < Hardness ≤ 306.245, Solids > 1952.435, Sulfate > 196.553 y 5.189 < Organic_carbon ≤ 5.339').
regla(arbol_gain_ratio, 5, '97.867 < Hardness ≤ 306.245, Solids > 1952.435, Sulfate > 196.553 y 23.542 < Organic_carbon ≤ 23.636').
regla(arbol_gain_ratio, 6, 'Hardness ≤ 97.867').

% --------------------------------------------------------------------
% Reglas de potabilidad (caminos del arbol que terminan en "potable")
% es_potable(+Modelo, -Nro, +Hardness, +Solids, +Sulfate, +OrganicCarbon)
% --------------------------------------------------------------------
es_potable(arbol_gain_ratio, 1, H, _, _, _) :-
    H > 97.867,
    H > 306.245.

es_potable(arbol_gain_ratio, 2, H, S, _, _) :-
    H > 97.867,
    H =< 306.245,
    S =< 1952.435.

es_potable(arbol_gain_ratio, 3, H, S, Sulf, _) :-
    H > 97.867,
    H =< 306.245,
    S > 1952.435,
    Sulf =< 196.553.

es_potable(arbol_gain_ratio, 4, H, S, Sulf, OC) :-
    H > 97.867,
    H =< 306.245,
    S > 1952.435,
    Sulf > 196.553,
    OC > 5.189,
    OC =< 5.339.

es_potable(arbol_gain_ratio, 5, H, S, Sulf, OC) :-
    H > 97.867,
    H =< 306.245,
    S > 1952.435,
    Sulf > 196.553,
    OC > 5.339,
    OC =< 23.636,
    OC > 23.542.

es_potable(arbol_gain_ratio, 6, H, _, _, _) :-
    H =< 97.867.

% --------------------------------------------------------------------
% Clasificacion
% clasificar(+Modelo, +H, +S, +Sulf, +OC, -Resultado, -NroRegla, -Descripcion)
% Resultado: potable | no_potable. Si no aplica ninguna regla,
% NroRegla y Descripcion quedan en null.
% --------------------------------------------------------------------
clasificar(M, H, S, Sulf, OC, potable, Nro, Desc) :-
    es_potable(M, Nro, H, S, Sulf, OC),
    !,
    regla(M, Nro, Desc).
clasificar(_, _, _, _, _, no_potable, null, null).
