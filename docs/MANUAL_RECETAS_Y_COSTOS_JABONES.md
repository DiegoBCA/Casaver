# Casa Verum — Manual de Recetas y Presupuesto de Costos (Jabones Botánicos)

> **Documento operativo para socio de producción**  
> Línea: 5 jabones artesanales saponificados en frío (`src/data/products.js`)  
> Moneda: Pesos Mexicanos (MXN) · Referencia de precios: distribuidores mexicanos de insumos cosméticos (medio mayoreo) · Fecha: Diciembre 2026

---

## 1. Resumen Ejecutivo y Estándar de Producción

Cada fórmula está estandarizada en **lotes base de 1,000 g de aceites y mantecas**, lo que rinde **12 barras terminadas de ~105–110 g** después de **6 semanas de curado**.

- **Empaque estándar:** `$14.00 MXN` por barra (`$168.00 MXN` por lote) — papel encerado/kraft + faja impresa + bolsa celofán compostable y sticker sello.
- **Servicios y consumibles de taller:** `$35.00 MXN` por lote (`$2.92 MXN` por barra) — agua, luz y limpieza.
- **Precio de venta al público (PVP):** tomado directamente del catálogo oficial de la tienda (`$180` o `$190 MXN`).

| Jabón Botánico | ID Catálogo | Peso Curado / Barra | Materia Prima / Lote | MP / Barra | COGS Total / Barra* | PVP | Utilidad Bruta / Barra | Margen Bruto |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Avena y Maderas** | `jabon-avena-maderas` | ~109.4 g | $297.75 | $24.81 | **$41.73** | $180.00 | $138.27 | **76.8%** |
| **Eucalipto y Menta** | `jabon-eucalipto` | ~109.4 g | $269.16 | $22.43 | **$39.35** | $180.00 | $140.65 | **78.1%** |
| **Arcilla Rosa** | `jabon-arcilla` | ~110.1 g | $321.25 | $26.77 | **$43.69** | $180.00 | $136.31 | **75.7%** |
| **Carbón Activado y Romero** | `jabon-carbon-activado` | ~108.9 g | $371.88 | $30.99 | **$47.91** | $190.00 | $142.09 | **74.8%** |
| **Miel de Azahar y Caléndula** | `jabon-miel-calendula` | ~108.5 g | $283.85 | $23.65 | **$40.57** | $190.00 | $149.43 | **78.6%** |
| **Bosque Invernal *(Navidad)*** | `jabon-navidad-pino-cedro` | ~109.7 g | $284.96 | $23.75 | **$40.66** | $195.00 | $154.34 | **79.1%** |
| **Nochebuena *(Navidad)*** | `jabon-navidad-canela-naranja` | ~108.5 g | $277.44 | $23.12 | **$40.04** | $195.00 | $154.96 | **79.5%** |
| **Estrella de Invierno *(Navidad)*** | `jabon-navidad-cacao-vainilla` | ~108.4 g | $323.44 | $26.95 | **$43.87** | $195.00 | $151.13 | **77.5%** |
| **Promedio (Línea permanente 60 u.)** | — | **~109.3 g** | **$308.78** | **$25.73** | **$42.65** | **$184.00** | **$141.35** | **76.8%** |

*\*COGS Total / Barra = Materia prima + Empaque ($14.00) + Servicios prorrateados ($2.92). Carga estos valores en el campo de **costo unitario** (`costNumeric`) dentro del panel `/admin` para que el dashboard calcule ganancias netas reales automáticamente.*

---

## 2. Inversión Inicial en Equipo y Taller (CAPEX — Pago Único)

Equipo recomendado para arrancar producción artesanal limpia, reproducible y segura en lotes de 12 a 24 barras:

| Equipo / Utensilio | Cantidad | Costo Estimado (MXN) | Notas |
| :--- | :---: | :---: | :--- |
| Moldes rectangulares de silicón con caja de madera (cap. 1.5–1.6 kg) | 2 | $980.00 | Permiten correr 2 lotes seguidos |
| Cortador de jabón con regla/guía de corte (alambre o guillotina) | 1 | $650.00 | Garantiza barras parejas de ~2.5 cm |
| Báscula digital de precisión (0.1 g, cap. 2–3 kg) | 1 | $420.00 | Indispensable para pesar NaOH exacto |
| Batidora de inmersión (brazo) uso exclusivo jabonería (≥400 W) | 1 | $580.00 | No mezclar con alimentos |
| Termómetro digital infrarrojo (láser) | 1 | $350.00 | Control rápido de lejía y aceites |
| Jarras PP5/vidrio, bowls acero inox. 304/316 y espátulas de silicón | 1 juego | $720.00 | Nunca usar aluminio ni teflón |
| Equipo de protección personal (lentes sellados, guantes nitrilo largos, KN95, mandil) | 1 kit | $450.00 | Uso obligatorio al manipular sosa |
| Estante / rejillas ventiladas de curado (madera sin tratar o recubierta) | 1 | $780.00 | Capacidad para 60–120 barras |
| Tiras medidoras de pH (0–14, 100 uds) + alcohol 96% + atomizador | 1 kit | $170.00 | Control de calidad y acabado |
| Sello acrílico/madera personalizado "Casa Verum" (opcional recomendado) | 1 | $250.00 | Eleva presentación artesanal |
| **TOTAL INVERSIÓN INICIAL EN EQUIPO (CAPEX)** | — | **$5,350.00** | — |

---

## 3. Protocolo de Seguridad (NaOH) y Proceso Estándar (SOP)

### Seguridad obligatoria antes de iniciar
- **Hidróxido de sodio (sosa cáustica, NaOH 99%):** es altamente corrosivo y genera vapores y calor extremo (>90 °C) al contacto con el agua.
- Usar **siempre** lentes sellados, guantes de nitrilo largos, manga larga, calzado cerrado y mascarilla. Trabajar en zona muy ventilada o bajo extractor.
- **Regla de oro:** agregar **SIEMPRE la sosa sobre el agua fría** despacio y agitando — **NUNCA el agua sobre la sosa**.
- Tener a mano vinagre blanco únicamente para neutralizar derrames en mesa (nunca aplicar vinagre sobre quemaduras en piel; lavar con agua fría abundante 15 minutos y acudir a urgencias).
- **Verificación de fórmula:** si se cambia algún proveedor, aceite o pureza de NaOH (p. ej. 98% vs 99%), **recalcular obligatoriamente** la receta en [SoapCalc](http://soapcalc.net/calc/SoapCalcWP.asp) o [Mendrulandia](https://calc.mendrulandia.es/) antes de producir.

### Proceso estándar en 8 pasos (Saponificación en Frío)
1. **Preparación (*mise en place*):** despejar la mesa, preparar molde de silicón y pesar por separado (a) aceites/mantecas, (b) agua destilada/infusión, (c) NaOH y (d) aditivos/aceites esenciales.
2. **Preparación de la lejía:** verter lentamente el NaOH sobre el agua destilada fría (o infusión congelada) en jarra de vidrio o polipropileno #5 (PP5). Mezclar hasta disolver por completo y dejar enfriar a **38–42 °C**.
3. **Fundido de mantecas y aceites:** fundir las mantecas sólidas a baño maría suave (o intervalos cortos en microondas), añadir los aceites líquidos y dejar reposar hasta alcanzar **38–42 °C** (excepción: Miel y Caléndula a 42–45 °C por la cera de abeja).
4. **Unión y emulsión:** cuando lejía y aceites estén dentro de ±3 °C, verter la lejía lentamente sobre los aceites (puedes usar colador fino). Mezclar primero con espátula y luego dar pulsos cortos con batidora de inmersión hasta **traza ligera** (al levantar el brazo deja una marca suave en la superficie).
5. **Aditivos y aceites esenciales:** incorporar exfoliantes, arcillas hidratadas, carbón disperso o miel en traza ligera; añadir los aceites esenciales al final y mezclar con espátula (no sobrebatir para evitar traza espesa).
6. **Enmoldado:** verter en el molde dando ligeros golpecitos contra la mesa para sacar burbujas de aire. Rociar la superficie con alcohol 96% para evitar ceniza de sosa.
7. **Reposo y corte (24–48 h):** tapar y abrigar con toalla durante 24 horas para favorecer la fase de gel *(**EXCEPCIÓN:** el jabón de Miel y Caléndula NO se abriga)*. Desmoldar entre 24 y 48 horas, cortar en **12 barras iguales** y sellar si se usa cuño.
8. **Curado (6 semanas) y control de pH:** colocar las barras separadas en rejilla ventilada, a la sombra y con humedad controlada, girándolas una vez por semana. Al completar 6 semanas, validar pH entre **8.5 y 10.0** con tira reactiva antes de empacar y vender.

---

## 4. Fichas Técnicas y Recetas Exactas (Lote Base: 1,000 g Aceites = 12 Barras)

### 4.1 Jabón Suave de Avena y Maderas
- **ID catálogo:** `jabon-avena-maderas` · **PVP:** `$180.00 MXN` · **Badge:** Favorito
- **Parámetros:** Sobreengrasado **8%** · Concentración de lejía **30%**
- **Rendimiento:** Peso húmedo `1,515.3 g` → Curado estimado `1,312.7 g` (**~109.4 g / barra × 12**)

| Fase | Ingrediente | Peso (g) | % sobre aceites | Costo / kg (MXN) | Costo Lote (MXN) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Aceites | Aceite de oliva virgen extra | 500.0 g | 50.0% | $190.00 | $95.00 |
| Aceites | Aceite de coco (76°) | 250.0 g | 25.0% | $135.00 | $33.75 |
| Aceites | Manteca de karité | 250.0 g | 25.0% | $290.00 | $72.50 |
| Lejía | Sosa cáustica (NaOH 99%) | **133.6 g** | — | $85.00 | $11.36 |
| Lejía | Agua destilada | **311.7 g** | — | $12.00 | $3.74 |
| Traza | Avena coloidal orgánica | 40.0 g | 4.0% | $260.00 | $10.40 |
| Traza | AE Cedro Atlas | 20.0 g | 2.0% | $1,800.00 | $36.00 |
| Traza | AE Sándalo Amyris | 10.0 g | 1.0% | $3,500.00 | $35.00 |
| **Subtotal** | **Materia prima del lote** | **1,515.3 g** | — | — | **$297.75** |

- **Costo unitario:** MP `$24.81` + Empaque `$14.00` + Servicios `$2.92` = **`$41.73 MXN / barra`**
- **Utilidad bruta:** **`$138.27 MXN / barra` (76.8%)**
- **Notas técnicas:** añadir la avena coloidal en traza ligera batiendo con espátula o 2 pulsos cortos; evita que se forme capa arenosa. Temperatura ideal: **38–40 °C**. Se recomienda espolvorear una pizca mínima de hojuela fina arriba como firma visual.

---

### 4.2 Jabón Fresco de Eucalipto y Menta
- **ID catálogo:** `jabon-eucalipto` · **PVP:** `$180.00 MXN` · **Badge:** Energizante
- **Parámetros:** Sobreengrasado **7%** · Concentración de lejía **30%**
- **Rendimiento:** Peso húmedo `1,519.7 g` → Curado estimado `1,312.8 g` (**~109.4 g / barra × 12**)

| Fase | Ingrediente | Peso (g) | % sobre aceites | Costo / kg (MXN) | Costo Lote (MXN) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Aceites | Aceite de oliva macerado en eucalipto | 550.0 g | 55.0% | $190.00 | $104.50 |
| Aceites | Aceite de coco (76°) | 270.0 g | 27.0% | $135.00 | $36.45 |
| Aceites | Manteca de karité | 180.0 g | 18.0% | $290.00 | $52.20 |
| Lejía | Sosa cáustica (NaOH 99%) | **136.4 g** | — | $85.00 | $11.59 |
| Lejía | Agua destilada | **318.3 g** | — | $12.00 | $3.82 |
| Macerado | Hojas secas de eucalipto *(filtrar)* | 15.0 g | 1.5% | $180.00 | $2.70 |
| Lejía | Sal marina fina *(disolver antes de NaOH)* | 15.0 g | 1.5% | $60.00 | $0.90 |
| Traza | Clorofila vegetal | 5.0 g | 0.5% | $1,200.00 | $6.00 |
| Traza | AE Eucalipto | 15.0 g | 1.5% | $1,400.00 | $21.00 |
| Traza | AE Menta piperita | 10.0 g | 1.0% | $1,800.00 | $18.00 |
| Traza | AE Árbol de té | 5.0 g | 0.5% | $2,400.00 | $12.00 |
| **Subtotal** | **Materia prima del lote** | **1,519.7 g** | — | — | **$269.16** |

- **Costo unitario:** MP `$22.43` + Empaque `$14.00` + Servicios `$2.92` = **`$39.35 MXN / barra`**
- **Utilidad bruta:** **`$140.65 MXN / barra` (78.1%)**
- **Notas técnicas:** macerar las hojas secas en el aceite de oliva mínimo 7 días en frío (o 2 horas a baño maría a 50 °C) y filtrar bien. **Disolver la sal marina en el agua destilada ANTES de añadir la sosa** para aportar dureza de barra. Nota: la clorofila vira de verde vivo a verde oliva suave durante el curado (color 100% natural).

---

### 4.3 Jabón Exfoliante de Arcilla Rosa
- **ID catálogo:** `jabon-arcilla` · **PVP:** `$180.00 MXN` · **Badge:** Bestseller
- **Parámetros:** Sobreengrasado **7%** · Concentración de lejía **30%**
- **Rendimiento:** Peso húmedo `1,529.3 g` → Curado estimado `1,321.2 g` (**~110.1 g / barra × 12**)

| Fase | Ingrediente | Peso (g) | % sobre aceites | Costo / kg (MXN) | Costo Lote (MXN) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Aceites | Aceite de oliva virgen extra | 400.0 g | 40.0% | $190.00 | $76.00 |
| Aceites | Aceite de coco (76°) | 250.0 g | 25.0% | $135.00 | $33.75 |
| Aceites | Aceite de almendras dulces | 200.0 g | 20.0% | $240.00 | $48.00 |
| Aceites | Manteca de cacao | 150.0 g | 15.0% | $360.00 | $54.00 |
| Lejía | Sosa cáustica (NaOH 99%) | **137.2 g** | — | $85.00 | $11.66 |
| Lejía | Agua destilada | **320.1 g** | — | $12.00 | $3.84 |
| Traza | Arcilla rosa francesa | 35.0 g | 3.5% | $280.00 | $9.80 |
| Traza | Semillas de amapola trituradas | 12.0 g | 1.2% | $350.00 | $4.20 |
| Traza | AE Geranio | 25.0 g | 2.5% | $3,200.00 | $80.00 |
| **Subtotal** | **Materia prima del lote** | **1,529.3 g** | — | — | **$321.25** |

- **Costo unitario:** MP `$26.77` + Empaque `$14.00` + Servicios `$2.92` = **`$43.69 MXN / barra`**
- **Utilidad bruta:** **`$136.31 MXN / barra` (75.7%)**
- **Notas técnicas:** hidratar previamente la arcilla rosa con **2 cucharadas tomadas del agua de la fórmula** hasta formar pasta lisa sin grumos. Agregar las semillas de amapola solo hasta alcanzar traza media para que queden suspendidas y no se vayan al fondo del molde. La manteca de cacao acelera un poco la traza: trabajar a **38 °C**.

---

### 4.4 Jabón Purificante de Carbón Activado y Romero
- **ID catálogo:** `jabon-carbon-activado` · **PVP:** `$190.00 MXN` · **Badge:** Nuevo
- **Parámetros:** Sobreengrasado **6%** · Concentración de lejía **30%**
- **Rendimiento:** Peso húmedo `1,508.3 g` → Curado estimado `1,306.6 g` (**~108.9 g / barra × 12**)

| Fase | Ingrediente | Peso (g) | % sobre aceites | Costo / kg (MXN) | Costo Lote (MXN) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Aceites | Aceite de oliva virgen extra | 450.0 g | 45.0% | $190.00 | $85.50 |
| Aceites | Aceite de coco (76°) | 250.0 g | 25.0% | $135.00 | $33.75 |
| Aceites | Manteca de mango | 220.0 g | 22.0% | $380.00 | $83.60 |
| Aceites | Aceite de jojoba virgen | 80.0 g | 8.0% | $1,100.00 | $88.00 |
| Lejía | Sosa cáustica (NaOH 99%) | **133.0 g** | — | $85.00 | $11.31 |
| Lejía | Infusión concentrada de romero *(fría/congelada)* | **310.3 g** | — | $12.00 | $3.72 |
| Infusión | Romero seco *(para infusión, colar)* | 15.0 g | 1.5% | $160.00 | $2.40 |
| Traza | Carbón activado de cáscara de coco | 20.0 g | 2.0% | $420.00 | $8.40 |
| Traza | AE Romero | 18.0 g | 1.8% | $1,600.00 | $28.80 |
| Traza | AE Ciprés | 12.0 g | 1.2% | $2,200.00 | $26.40 |
| **Subtotal** | **Materia prima del lote** | **1,508.3 g** | — | — | **$371.88** |

- **Costo unitario:** MP `$30.99` + Empaque `$14.00` + Servicios `$2.92` = **`$47.91 MXN / barra`**
- **Utilidad bruta:** **`$142.09 MXN / barra` (74.8%)**
- **Notas técnicas:** preparar infusión muy cargada con los 15 g de romero seco, colar perfecto y **congelar en cubos de hielo** antes de agregar la sosa (evita que la infusión se queme y huela mal). Dispersar el carbón activado en 2 cucharadas de aceite reservado de la misma fórmula para lograr negro obsidiana uniforme sin grumos. *Tip de costo:* el aceite de jojoba representa `$88.00` por lote (23.7% del costo MP); usar jojoba prensada en frío de proveedor de mayoreo mantiene el margen en 74.8%.

---

### 4.5 Jabón Nutritivo de Miel de Azahar y Caléndula
- **ID catálogo:** `jabon-miel-calendula` · **PVP:** `$190.00 MXN` · **Badge:** Nuevo
- **Parámetros:** Sobreengrasado **8%** · Concentración de lejía **32%** *(reducida para compensar humedad de la miel)*
- **Rendimiento:** Peso húmedo `1,485.6 g` → Curado estimado `1,301.9 g` (**~108.5 g / barra × 12**)

| Fase | Ingrediente | Peso (g) | % sobre aceites | Costo / kg (MXN) | Costo Lote (MXN) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Aceites | Aceite de oliva virgen extra | 430.0 g | 43.0% | $190.00 | $81.70 |
| Aceites | Aceite de coco (76°) | 250.0 g | 25.0% | $135.00 | $33.75 |
| Aceites | Aceite de aguacate virgen | 200.0 g | 20.0% | $230.00 | $46.00 |
| Aceites | Manteca de karité | 100.0 g | 10.0% | $290.00 | $29.00 |
| Aceites | Cera de abeja virgen | 20.0 g | 2.0% | $320.00 | $6.40 |
| Lejía | Sosa cáustica (NaOH 99%) | **133.0 g** | — | $85.00 | $11.31 |
| Lejía | Agua destilada / infusión fría de caléndula | **282.6 g** | — | $12.00 | $3.39 |
| Traza | Miel cruda de azahar | 30.0 g | 3.0% | $220.00 | $6.60 |
| Traza | Flores secas de caléndula officinalis | 15.0 g | 1.5% | $380.00 | $5.70 |
| Traza | AE Naranja dulce / Azahar-Petitgrain | 25.0 g | 2.5% | $2,400.00 | $60.00 |
| **Subtotal** | **Materia prima del lote** | **1,485.6 g** | — | — | **$283.85** |

- **Costo unitario:** MP `$23.65` + Empaque `$14.00` + Servicios `$2.92` = **`$40.57 MXN / barra`**
- **Utilidad bruta:** **`$149.43 MXN / barra` (78.6%)**

> **⚠️ ADVERTENCIA CRÍTICA — Control térmico con miel y cera de abeja:**  
> Fundir primero la **cera de abeja (~62–65 °C)** junto con la manteca de karité, luego incorporar los aceites líquidos y dejar enfriar. Trabajar la mezcla a **42–45 °C** (**no superar 48 °C** al añadir la miel diluida en 1 cucharada tibia del agua de fórmula). **NO abrigar el molde** (dejar destapado en lugar fresco o refrigerar 12 horas si se calienta): la miel acelera la reacción exotérmica y puede causar efecto *volcán* si se sobrecalienta.

---

### Edición de Temporada — Colección de Navidad (3 Jabones, PVP `$195.00 MXN`)

Las siguientes 3 fórmulas corresponden a la **Colección de Navidad** mostrada en la sección `#temporada` de la tienda. Mantienen el mismo estándar de lote base (**1,000 g de aceites → 12 barras curadas**, empaque `$14.00/u`, servicios `$35.00/lote`).

### 4.6 Jabón Bosque Invernal (Pino, Cedro y Menta)
- **ID catálogo:** `jabon-navidad-pino-cedro` · **PVP:** `$195.00 MXN` · **Badge:** Edición Navidad
- **Parámetros:** Sobreengrasado **7%** · Concentración de lejía **30%**
- **Rendimiento:** Peso húmedo `1,521.7 g` → Curado estimado `1,316.2 g` (**~109.7 g / barra × 12**)

| Fase | Ingrediente | Peso (g) | % sobre aceites | Costo / kg (MXN) | Costo Lote (MXN) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Aceites | Aceite de oliva virgen extra | 450.0 g | 45.0% | $190.00 | $85.50 |
| Aceites | Aceite de coco (76°) | 250.0 g | 25.0% | $135.00 | $33.75 |
| Aceites | Manteca de karité | 200.0 g | 20.0% | $290.00 | $58.00 |
| Aceites | Aceite de almendras dulces | 100.0 g | 10.0% | $240.00 | $24.00 |
| Lejía | Sosa cáustica (NaOH 99%) | **135.5 g** | — | $85.00 | $11.52 |
| Lejía | Agua destilada | **316.2 g** | — | $12.00 | $3.79 |
| Traza | Arcilla verde francesa | 20.0 g | 2.0% | $240.00 | $4.80 |
| Traza | Caolín blanco (arcilla blanca) | 15.0 g | 1.5% | $160.00 | $2.40 |
| Traza | AE Pino silvestre | 18.0 g | 1.8% | $1,700.00 | $30.60 |
| Traza | AE Cedro Atlas | 10.0 g | 1.0% | $1,800.00 | $18.00 |
| Traza | AE Menta piperita | 7.0 g | 0.7% | $1,800.00 | $12.60 |
| **Subtotal** | **Materia prima del lote** | **1,521.7 g** | — | — | **$284.96** |

- **Costo unitario:** MP `$23.75` + Empaque `$14.00` + Servicios `$2.92` = **`$40.66 MXN / barra`**
- **Utilidad bruta:** **`$154.34 MXN / barra` (79.1%)**
- **Notas técnicas:** dividir la traza ligera en **80% base verde** (arcilla verde hidratada en 1.5 cdas de agua de la fórmula) y **20% capa superior nevada** (caolín blanco hidratado en 1 cda). Verter el verde primero y coronar con el blanco texturizado tipo nieve.

---

### 4.7 Jabón Nochebuena (Naranja, Canela y Clavo)
- **ID catálogo:** `jabon-navidad-canela-naranja` · **PVP:** `$195.00 MXN` · **Badge:** Edición Navidad
- **Parámetros:** Sobreengrasado **8%** · Concentración de lejía **30%**
- **Rendimiento:** Peso húmedo `1,507.0 g` → Curado estimado `1,301.8 g` (**~108.5 g / barra × 12**)

| Fase | Ingrediente | Peso (g) | % sobre aceites | Costo / kg (MXN) | Costo Lote (MXN) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Aceites | Aceite de oliva virgen extra | 430.0 g | 43.0% | $190.00 | $81.70 |
| Aceites | Aceite de coco (76°) | 250.0 g | 25.0% | $135.00 | $33.75 |
| Aceites | Manteca de cacao | 170.0 g | 17.0% | $360.00 | $61.20 |
| Aceites | Aceite de aguacate virgen | 150.0 g | 15.0% | $230.00 | $34.50 |
| Lejía | Sosa cáustica (NaOH 99%) | **135.3 g** | — | $85.00 | $11.50 |
| Lejía | Agua destilada | **315.7 g** | — | $12.00 | $3.79 |
| Traza | Cacao puro en polvo | 12.0 g | 1.2% | $340.00 | $4.08 |
| Traza | Canela molida fina | 4.0 g | 0.4% | $280.00 | $1.12 |
| Traza | Cáscara de naranja dulce molida | 10.0 g | 1.0% | $220.00 | $2.20 |
| Traza | AE Naranja dulce | 24.0 g | 2.4% | $1,200.00 | $28.80 |
| Traza | AE Canela *(máx. IFRA)* | 4.0 g | 0.4% | $2,600.00 | $10.40 |
| Traza | AE Clavo *(máx. IFRA)* | 2.0 g | 0.2% | $2,200.00 | $4.40 |
| **Subtotal** | **Materia prima del lote** | **1,507.0 g** | — | — | **$277.44** |

- **Costo unitario:** MP `$23.12` + Empaque `$14.00` + Servicios `$2.92` = **`$40.04 MXN / barra`**
- **Utilidad bruta:** **`$154.96 MXN / barra` (79.5%)**

> **⚠️ SEGURIDAD DÉRMICA CRÍTICA (IFRA):**  
> **NO exceder 0.4% de AE de Canela (`4 g`) ni 0.2% de AE de Clavo (`2 g`)** sobre el peso de los aceites: son aceites dermocáusticos/sensibilizantes en dosis elevadas. Además, aceleran fuertemente la traza; trabajar con aceites y lejía a **36–38 °C** y mezclar únicamente con espátula al incorporarlos.

---

### 4.8 Jabón Estrella de Invierno (Cacao, Vainilla y Arándano)
- **ID catálogo:** `jabon-navidad-cacao-vainilla` · **PVP:** `$195.00 MXN` · **Badge:** Edición Navidad
- **Parámetros:** Sobreengrasado **8%** · Concentración de lejía **30%**
- **Rendimiento:** Peso húmedo `1,505.0 g` → Curado estimado `1,301.2 g` (**~108.4 g / barra × 12**)

| Fase | Ingrediente | Peso (g) | % sobre aceites | Costo / kg (MXN) | Costo Lote (MXN) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Aceites | Aceite de oliva virgen extra | 420.0 g | 42.0% | $190.00 | $79.80 |
| Aceites | Aceite de coco (76°) | 250.0 g | 25.0% | $135.00 | $33.75 |
| Aceites | Manteca de karité | 180.0 g | 18.0% | $290.00 | $52.20 |
| Aceites | Manteca de cacao | 150.0 g | 15.0% | $360.00 | $54.00 |
| Lejía | Sosa cáustica (NaOH 99%) | **134.4 g** | — | $85.00 | $11.42 |
| Lejía | Agua destilada | **313.6 g** | — | $12.00 | $3.76 |
| Traza | Cacao puro en polvo | 15.0 g | 1.5% | $340.00 | $5.10 |
| Traza | Polvo de arándano rojo | 12.0 g | 1.2% | $550.00 | $6.60 |
| Traza | Resinoide / AE Benjuí de Siam | 12.0 g | 1.2% | $2,800.00 | $33.60 |
| Traza | Fragancia natural de Vainilla (sin ftalatos) | 18.0 g | 1.8% | $2,400.00 | $43.20 |
| **Subtotal** | **Materia prima del lote** | **1,505.0 g** | — | — | **$323.44** |

- **Costo unitario:** MP `$26.95` + Empaque `$14.00` + Servicios `$2.92` = **`$43.87 MXN / barra`**
- **Utilidad bruta:** **`$151.13 MXN / barra` (77.5%)**
- **Notas técnicas:** la vainillina oscurece naturalmente el jabón a tono caramelo/chocolate durante el curado. Dividir la mezcla: agregar **cacao y vainilla a la capa base (60%)** y dejar la **capa superior crema (40%) sin vainilla**, coronando con motas de polvo de arándano rojo para mantener el contraste crema-chocolate de la fotografía.

---

## 5. Presupuesto Consolidado del Lote Piloto (60 Barras) y Desembolso de Arranque

Es fundamental separar el **costo real consumido en 5 lotes (60 barras)** del **desembolso de caja Día 1**, ya que los proveedores venden en presentaciones mínimas (que dejan inventario sobrante para futuros lotes).

### 5.1 Lista de materiales consolidada (BOM) — Consumo exacto 5 lotes (60 barras)

| Insumo | Cantidad Total Usada | Costo Consumido (MXN) |
| :--- | :---: | :---: |
| Aceite de oliva virgen extra | 2,330.0 g | $442.70 |
| Aceite de coco (76°) | 1,270.0 g | $171.45 |
| Manteca de karité | 530.0 g | $153.70 |
| Manteca de cacao | 150.0 g | $54.00 |
| Aceite de almendras dulces | 200.0 g | $48.00 |
| Aceite de jojoba virgen | 80.0 g | $88.00 |
| Manteca de mango | 220.0 g | $83.60 |
| Aceite de aguacate virgen | 200.0 g | $46.00 |
| Cera de abeja virgen | 20.0 g | $6.40 |
| Sosa cáustica (NaOH 99%) | 673.2 g | $57.22 |
| Agua destilada | 1,543.0 g | $18.52 |
| Avena coloidal orgánica | 40.0 g | $10.40 |
| Arcilla rosa francesa | 35.0 g | $9.80 |
| Carbón activado de coco | 20.0 g | $8.40 |
| Clorofila vegetal | 5.0 g | $6.00 |
| Botánicos secos (eucalipto, romero, caléndula, amapola, sal marina, miel) | 102.0 g | $22.50 |
| Aceites esenciales puros (9 variedades) | 140.0 g | $317.20 |
| **Subtotal Materia Prima Consumida (5 lotes)** | — | **$1,543.89** |
| **Empaque (60 barras × $14.00)** | 60 kits | **$840.00** |
| **Servicios de taller (5 lotes × $35.00)** | 5 lotes | **$175.00** |
| **COSTO TOTAL DE PRODUCCIÓN (COGS — 60 BARRAS)** | **60 barras** | **$2,558.89** |

### 5.2 Desembolso real de caja Día 1 (Equipo + Compra mínima + 100 empaques)

| Rubro | Detalle | Monto (MXN) |
| :--- | :--- | :---: |
| **Equipo y taller (CAPEX)** | Moldes, cortador, báscula, batidora, termómetro, EPP, rejillas, pH, sello | **$5,350.00** |
| **Compra mínima insumos** | Garrafas/presentaciones de proveedor (rinden ~2–3× el piloto en aceites/AE) | **$4,200.00** |
| **Empaque inicial (100 uds)** | 100 pliegos papel ($350) + 100 fajas impresas ($600) + 100 bolsas/sello ($450) | **$1,400.00** |
| **TOTAL PRESUPUESTO DE ARRANQUE DÍA 1** | **Inversión total requerida para abrir producción** | **$10,950.00** |

**Inventario sobrante tras producir las primeras 60 barras:** quedan aproximadamente **`$2,656 MXN` en materia prima** y **40 empaques completos (`$560 MXN`)** listos para siguientes lotes.

### 5.3 Punto de equilibrio (Break-even)
- **Sobre utilidad bruta (`$141.35 MXN/barra`):** recuperar el 100% de los `$10,950.00` requiere vender **78 barras** (~6.5 lotes).
- **Sobre utilidad neta operativa (`$110.11 MXN/barra`, descontando mano de obra, Mercado Pago y merma):** recuperar el 100% del arranque requiere vender **100 barras** (~8.3 lotes).

### 5.4 Presupuesto adicional — Colección de Navidad (3 lotes = 36 barras)

| Concepto (Temporada Navidad) | Cantidad | Costo / Barra (MXN) | Total 36 Barras (MXN) |
| :--- | :---: | :---: | :---: |
| Materia prima Bosque Invernal | 12 barras | $23.75 | $284.96 |
| Materia prima Nochebuena | 12 barras | $23.12 | $277.44 |
| Materia prima Estrella de Invierno | 12 barras | $26.95 | $323.44 |
| **Subtotal Materia Prima Navidad** | **3 lotes** | **$24.61** | **$885.84** |
| Empaque (36 × $14.00) | 36 kits | $14.00 | $504.00 |
| Servicios de taller (3 × $35.00) | 3 lotes | $2.92 | $105.00 |
| **COGS Total Edición Navidad** | **36 barras** | **$41.52** | **$1,494.84** |
| **Ventas Brutas Navidad (36 × $195.00)** | **36 barras** | **$195.00** | **$7,020.00** |
| **Utilidad Bruta Edición Navidad** | — | **$153.48** | **$5,525.16 (78.7%)** |

---

## 6. Rentabilidad Real y Esquema Sugerido entre Socios (Piloto 60 Barras)

Mezcla del piloto: **36 barras × $180** (`$6,480`) + **24 barras × $190** (`$4,560`) = **`$11,040.00 MXN` en ventas brutas**.

| Concepto Financiero | Total 60 Barras (MXN) | Promedio / Barra | % sobre Ventas |
| :--- | :---: | :---: | :---: |
| **Ventas Brutas (PVP)** | **$11,040.00** | **$184.00** | **100.0%** |
| (−) Materia prima consumida | −$1,543.89 | −$25.73 | −14.0% |
| (−) Empaque completo | −$840.00 | −$14.00 | −7.6% |
| (−) Servicios (agua, luz, limpieza) | −$175.00 | −$2.92 | −1.6% |
| **= Utilidad Bruta (COGS total: $2,558.89)** | **$8,481.11** | **$141.35** | **76.8%** |
| (−) Mano de obra de producción ($216/lote = $18/barra) | −$1,080.00 | −$18.00 | −9.8% |
| (−) Comisión estimada Mercado Pago (~6.5% promedio) | −$717.60 | −$11.96 | −6.5% |
| (−) Reserva de merma y pruebas (5% sobre MP) | −$77.19 | −$1.29 | −0.7% |
| **= Utilidad Neta Operativa Estimada** | **$6,606.32** | **$110.11** | **59.8%** |

**Recomendación de acuerdo entre socios:**
1. **Reembolsar primero costos directos y mano de obra** (`$18.00/barra` al socio productor por elaborar, cortar, curar y empacar; registrar estos lotes y gastos en el módulo de **Gastos** de `/admin`).
2. **Apartar un fondo de reinversión** (p. ej. 20–30% de la utilidad neta) para comprar materia prima del siguiente ciclo sin volver a poner capital propio.
3. **Repartir la utilidad neta remanente** según el porcentaje acordado entre ambos socios (después de validar las ventas reales en el panel `/admin`).

---

## 7. Checklist de Control de Calidad y Bitácora Imprimible de Lote

### Checklist antes de empacar y enviar a tienda
- [ ] Curado completo mínimo de **6 semanas** (42 días) documentado.
- [ ] Prueba de **pH con tira reactiva entre 8.5 y 10.0** (sobre barra humedecida).
- [ ] Dureza firme, superficie sin exudado (aceite libre) ni grietas profundas.
- [ ] Sin manchas rancias ni aroma alterado (rancidez / *DOS*).
- [ ] Peso final verificado (objetivo **105–112 g** por barra).
- [ ] Etiqueta con nombre oficial, ingredientes, número de lote, fecha de curado y advertencia de uso externo.
- [ ] Actualización de stock y costo unitario (`costNumeric`) en `/admin`.

### Bitácora de producción (Imprimir una hoja por sesión)

| Campo | Registro |
| :--- | :--- |
| **No. de Lote (formato `CV-YYYYMMDD-01`)** | `CV-________-__` |
| **Receta / Producto** | |
| **Fecha de elaboración** | `____ / ____ / 20__` |
| **Fecha fin de curado (+42 días)** | `____ / ____ / 20__` |
| **Responsable de producción** | |
| **Proveedor / Lote NaOH (pureza %)** | |
| **Temp. lejía al mezclar (°C)** | `_____ °C` |
| **Temp. aceites al mezclar (°C)** | `_____ °C` |
| **Hora de enmoldado / Tipo de abrigo** | |
| **No. de barras cortadas / Peso promedio húmedo (g)** | `___ barras / _____ g` |
| **Peso promedio curado (g) — Semana 6** | `_____ g` |
| **pH final medido (rango seguro 8.5–10.0)** | `pH _____` |
| **Observaciones (traza, color, aroma, merma)** | |
| **Aprobado para venta (Firma)** | |
