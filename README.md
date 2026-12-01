# AquaLogic: sistema experto de potabilidad de agua

Aplicación web que clasifica una muestra de agua como **potable** o **no potable** a partir de cuatro parámetros fisicoquímicos: `Hardness`, `Solids`, `Sulfate` y `Organic_carbon`.

El **backend está escrito en Prolog** (paradigma lógico). La base de conocimiento contiene los modelos y las reglas extraídas de árboles de decisión entrenados en RapidMiner, y se expone mediante una API HTTP/JSON. El **frontend** es una interfaz web (HTML, CSS y JavaScript) que consume esa API.

Trabajo práctico de la cátedra **Paradigmas y Lenguajes de Programación**, continuación del sistema experto por consola desarrollado con la metodología CRISP-DM.

---

## Arquitectura

```
┌──────────────────────┐   HTTP / JSON    ┌──────────────────────────────┐
│  Frontend (browser)  │ ───────────────► │  server.pl (SWI-Prolog)      │
│  index.html / app.js │ ◄─────────────── │  http_dispatch + http_json   │
└──────────────────────┘                  └──────────────┬───────────────┘
                                                         │ consulta
                                          ┌──────────────▼───────────────┐
                                          │  knowledge_base.pl           │
                                          │  hechos: modelo/3, regla/3   │
                                          │  reglas: es_potable/6        │
                                          └──────────────────────────────┘
```

- **`knowledge_base.pl`**: hechos y reglas. El modelo es un argumento de `es_potable/6`, así que la unificación selecciona qué cláusulas se evalúan. Para agregar un modelo nuevo solo hay que sumar hechos y cláusulas con otro identificador.
- **`server.pl`**: traduce HTTP ↔ consultas Prolog. No contiene lógica de clasificación.
- **`frontend/`**: interfaz con barra lateral y dos secciones:
  - **Predicción**: registra una medición, permite elegir el modelo (se muestra su accuracy) y presenta el resultado, la regla que se activó y un historial de la sesión.
  - **Comparación de modelos**: muestra la accuracy, los hiperparámetros y las reglas de cada modelo registrado.

## Estructura del proyecto

```
.
├── backend/
│   ├── knowledge_base.pl   # Modelos, hiperparámetros y reglas de potabilidad
│   └── server.pl           # Servidor HTTP y endpoints de la API
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── README.md
```

## Requisitos

- [SWI-Prolog](https://www.swi-prolog.org/) 9 o superior (probado con 10.0.2).
- Un navegador web.

No se requieren dependencias adicionales: las librerías HTTP vienen incluidas en SWI-Prolog.

## Ejecución

Desde la raíz del proyecto:

```bash
swipl backend/server.pl
```

Después abrir **http://localhost:8080** en el navegador.

Para detener el servidor desde la consola de Prolog:

```prolog
?- detener_servidor.
?- halt.
```

## API

### `GET /api/models`

Devuelve los modelos registrados con su accuracy, hiperparámetros y reglas.

```json
{
  "models": [
    {
      "id": "arbol_gain_ratio",
      "name": "Árbol de decisión (Gain Ratio)",
      "accuracy": 62.02,
      "params": { "criterio": "Gain Ratio", "profundidad_maxima": 10, "poda": "Sí", "division": "70% entrenamiento / 30% prueba (estratificada)" },
      "rules": [ { "number": 1, "description": "Hardness > 306.245" } ]
    }
  ]
}
```

### `POST /api/predict`

Clasifica una medición con el modelo indicado.

**Request**

```json
{
  "model": "arbol_gain_ratio",
  "hardness": 80.0,
  "solids": 2000.0,
  "sulfate": 250.0,
  "organic_carbon": 10.0
}
```

**Response `200`**

```json
{
  "potable": true,
  "result": "potable",
  "rule": { "number": 6, "description": "Hardness ≤ 97.867" },
  "model": { "id": "arbol_gain_ratio", "name": "Árbol de decisión (Gain Ratio)", "accuracy": 62.02 }
}
```

Si la muestra no cumple ninguna regla, `potable` es `false` y `rule.number`/`rule.description` son `null`.

**Errores**

| Código | Causa |
| ------ | ----- |
| `400`  | Cuerpo no JSON, faltan campos o algún valor no es un número ≥ 0 |
| `404`  | El modelo solicitado no existe |

## Datos y proceso CRISP-DM

Dataset público **Water Quality and Potability** (Kaggle): 3.276 muestras, 9 atributos de entrada y la variable objetivo `Potability` (1 = potable, 0 = no potable).

1. **Comprensión del problema**: automatizar una clasificación inicial de potabilidad a partir de parámetros fisicoquímicos.
2. **Comprensión de los datos**: revisión de las variables del dataset y de sus unidades.
3. **Preparación**: `Potability` como etiqueta binaria y división estratificada en entrenamiento (70 %) y prueba (30 %, 982 muestras).
4. **Modelado**: árbol de decisión con Gain Ratio, profundidad máxima 10 y poda activada.
5. **Evaluación**: **accuracy de 62,02 %** sobre el conjunto de prueba.
6. **Despliegue**: reglas traducidas a Prolog y expuestas mediante una API HTTP consumida por la interfaz web.

### Variables utilizadas

| Variable         | Descripción                                          | Unidad |
| ---------------- | ---------------------------------------------------- | ------ |
| `Hardness`       | Dureza del agua (sales de calcio y magnesio)         | mg/L   |
| `Solids`         | Sólidos disueltos totales (TDS)                      | ppm    |
| `Sulfate`        | Concentración de sulfatos                            | mg/L   |
| `Organic_carbon` | Carbono contenido en compuestos orgánicos            | ppm    |

## Reglas del modelo por defecto (`arbol_gain_ratio`)

Una muestra es potable si cumple al menos una de estas reglas:

1. `Hardness > 306.245`
2. `97.867 < Hardness ≤ 306.245` y `Solids ≤ 1952.435`
3. `97.867 < Hardness ≤ 306.245`, `Solids > 1952.435` y `Sulfate ≤ 196.553`
4. `97.867 < Hardness ≤ 306.245`, `Solids > 1952.435`, `Sulfate > 196.553` y `5.189 < Organic_carbon ≤ 5.339`
5. `97.867 < Hardness ≤ 306.245`, `Solids > 1952.435`, `Sulfate > 196.553` y `23.542 < Organic_carbon ≤ 23.636`
6. `Hardness ≤ 97.867`

Si no se cumple ninguna, la muestra se clasifica como no potable. Los umbrales provienen del árbol de decisión y **no deben interpretarse como límites regulatorios**.

## Casos de prueba

| Entrada (Hardness, Solids, Sulfate, Organic_carbon) | Resultado                 |
| --------------------------------------------------- | ------------------------- |
| (80.0, 2000.0, 250.0, 10.0)                         | Potable (regla 6)         |
| (200.0, 5000.0, 300.0, 12.0)                        | No potable (sin regla)    |

## Integrantes

- Caruk, María
- Donda, Melisa
- Pedernera Theisen, Nahuel Thomas
- Pergher, Lucas Maurice
