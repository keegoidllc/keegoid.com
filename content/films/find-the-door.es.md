+++
title = "Encuentra la puerta"
original_title = "Find the Door"
slug = "encuentra-la-puerta"
description = "Una terapia génica, un cuarto oscuro y una puerta. Mira el corto de cuatro minutos y medio y descubre qué halló el ensayo, qué salió mal y qué no pudo demostrar."
date = 2026-12-22T09:00:00-08:00
draft = false
layout = "film"
landing = true
outputs = ["HTML"]
content_offer = "reserved"
film_guide = "daily"
themes = ["vision", "gene therapy", "what a test can miss"]

question = "El cuarto está a oscuras. ¿Puedes encontrar la puerta?"
intro = "Hay personas que nacen con las dos copias de un gen dañadas. Cuando baja la luz, dejan de ver el cuarto. Jesse le construye a Lara una maqueta de la prueba que tuvo que superar una terapia génica."
video = "find-the-door-es-v3-1080p.mp4"
seconds = 269
chapters = [
  { at = 0, title = "El cuarto oscuro" },
  { at = 39, title = "El recorrido" },
  { at = 65, title = "Los veinte y los nueve" },
  { at = 80, title = "Un lux" },
  { at = 110, title = "Qué podría estar mal" },
  { at = 159, title = "Los riesgos" },
  { at = 195, title = "Los nueve" },
  { at = 236, title = "A oscuras otra vez" },
]

[counts.one-lux]
title = "¿Quién pasó la prueba con un lux?"
groups = [
  { label = "Tratamiento inmediato", hit = 13, of = 20 },
  { label = "Un año de espera", hit = 0, of = 9 },
]
note = "Cada círculo es una persona evaluada al cabo de un año. Una de las personas tratadas también había pasado la prueba con un lux antes de la cirugía, algo que se descubrió después. Por eso no podemos decir que los 13 casos sean logros nuevos. Excluirla no cambió los resultados."

[[sources]]
id = "russell"
title = "El ensayo aleatorizado, resultados al año"
detail = "Russell et al. · The Lancet · 2017 · en inglés"
url = "https://pubmed.ncbi.nlm.nih.gov/28712537/"
[[sources]]
id = "fda"
title = "La revisión clínica de la FDA"
detail = "FDA · 2017 · PDF, págs. 44, 47, 55, 64, 71–72 y 75 · en inglés"
url = "https://www.fda.gov/media/110606/download#page=71"
[[sources]]
id = "maguire2019"
title = "Los nueve, un año después de su tratamiento"
detail = "Maguire et al. · Ophthalmology · 2019 · en inglés"
url = "https://pubmed.ncbi.nlm.nih.gov/31443789/"
[[sources]]
id = "maguire2021"
title = "Seguimiento a los tres y cuatro años"
detail = "Maguire et al. · Ophthalmology · 2021 · en inglés"
url = "https://pubmed.ncbi.nlm.nih.gov/33798654/"
[[sources]]
id = "nagiel"
title = "Estudio de seguridad con 87 pacientes en Estados Unidos"
detail = "Nagiel et al. · Ophthalmology · 2026 · en inglés"
url = "https://pubmed.ncbi.nlm.nih.gov/42486371/"
[[sources]]
id = "bonn"
title = "Pérdida de tejido en un segundo grupo de pacientes"
detail = "Sassen et al. · Ophthalmologica · 2026 · en inglés"
url = "https://pubmed.ncbi.nlm.nih.gov/41379738/"
[[sources]]
id = "chung"
title = "Cómo se puso a prueba el recorrido"
detail = "Chung et al. · 2018 · Texto completo gratis, en inglés"
url = "https://pmc.ncbi.nlm.nih.gov/articles/PMC5764825/"
+++

## Qué encontró el ensayo

El gen se llama *RPE65*. Para participar había que tener alteraciones en sus dos copias y suficientes células vivas en la retina para que la terapia pudiera actuar. También había que reprobar el recorrido con la luz más baja, un lux, que es más o menos la luz de una noche de verano sin luna. {{< cite russell fda >}}

Participaron 31 personas de 4 a 44 años. El azar asignó a 21 al grupo que recibió el tratamiento de inmediato y a 10 al grupo que esperó un año. Una persona se retiró de cada grupo antes del tratamiento. Por eso el corto habla de veinte y de nueve. {{< cite russell >}}

El recorrido medía metro y medio por tres. Había que seguir unas flechas y esquivar obstáculos hasta llegar a una puerta. Para pasar, se permitían menos de cuatro errores y un máximo de tres minutos. El equipo usó 12 recorridos distintos, así que recordar el anterior no servía de mucho. {{< cite russell >}}

{{< counts one-lux >}}

La pregunta principal era con cuántos niveles menos de luz podía pasar cada persona después de un año, usando los dos ojos. El primer plan también sumaba el puntaje de cada ojo por separado. Eso cambió durante el ensayo, antes de analizar los datos. Había siete niveles, de 400 lux a uno. El grupo tratado mejoró 1.8 niveles en promedio y el grupo que esperó, 0.2. La diferencia es de 1.6 niveles (intervalo de confianza del 95%: 0.72 a 2.41; p = 0.0013). El cálculo incluye a las 31 personas. A las dos que se retiraron se les asignó un cambio de cero. {{< cite russell fda >}}

## Qué pasó con los nueve

Los nueve recibieron el tratamiento cuando terminó su año de espera. Un año después pasaban, en promedio, con 2.1 niveles menos de luz. Los primeros 20 habían mejorado 1.9 en el mismo plazo. {{< cite maguire2019 >}}

La mejora se mantuvo. Al tercer año, los nueve seguían 2.4 niveles por encima de su punto de partida. Al cuarto año, el primer grupo seguía 1.7 por encima. {{< cite maguire2021 >}} Para entonces todos habían recibido el tratamiento y ya no quedaba un grupo sin tratar con el cual compararlos.

Entre los nueve había una mujer de 19 años. La inyección adelgazó el centro de su retina y perdió para siempre la visión central de un ojo. Después del tratamiento también podía caminar sola de noche, algo que antes no podía hacer. La revisión de la FDA señala que esa mejora se mantuvo a pesar de la pérdida. {{< cite fda >}}

## Qué salió mal

**Pérdida permanente de visión.** Les ocurrió a 2 de las 41 personas tratadas en este ensayo y en uno anterior, en un ojo cada una. Una fue la mujer de 19 años. La otra fue un hombre del ensayo anterior. Tuvo una infección en el ojo y después presión ocular alta y persistente, que le dañó el nervio óptico. {{< cite fda >}}

**Problemas en el primer año.** De las 20 personas tratadas de inmediato, cuatro tuvieron presión alta en el ojo, tres desarrollaron cataratas y dos sufrieron desgarros de retina. La mayoría de estos problemas fueron leves. La presión alta y los desgarros se resolvieron. Dos personas seguían con cataratas al terminar el año. {{< cite russell >}}

**Un desprendimiento posterior.** Una persona del primer grupo tuvo un desprendimiento de retina alrededor del cuarto año. Eso afectó los resultados de ese grupo en la prueba de letras. {{< cite maguire2021 >}}

**Tejido perdido.** En un estudio posterior en Estados Unidos, 24 de 87 pacientes presentaron atrofia o cambios relacionados en el fondo del ojo, por lo general en menos de un año. La mayoría de los casos se clasificaron como leves (80%) y el resto como moderados. Hasta ahora, los ojos con esos cambios y los ojos sin ellos obtienen resultados parecidos en promedio. La mitad de los pacientes tuvo menos de 3.7 años de seguimiento y en el estudio no hubo nadie sin tratar. {{< cite nagiel >}} En otro grupo de pacientes se vieron cambios similares en 16 de 32 ojos. {{< cite bonn >}}

## Qué no pudo demostrar el ensayo

**Cuánto se debió a la esperanza o a la práctica.** No hubo una cirugía simulada, así que todos sabían si habían recibido el tratamiento. Quienes calificaban los videos no lo sabían. Aun así, cuatro de los nueve que esperaron mejoraron al menos un nivel. Además, los dos grupos no empezaron del todo parejos. {{< cite russell fda >}}

**Si podían leer letras más pequeñas.** En la prueba de letras, el grupo tratado ganó 8.1 letras y el grupo que esperó, 1.6. Esa diferencia podría ser casualidad (p = 0.17). {{< cite russell >}}

**Qué cambió en casa.** Las personas tratadas dijeron tener menos dificultades en sus actividades diarias, pero sabían que habían recibido el tratamiento. También hubo evaluaciones en sus casas, aunque no se había previsto un análisis formal. La revisión de la FDA pide cautela con ambos datos. {{< cite fda >}}

**Si le sirve a alguien más.** La terapia, voretigén neparvovec (Luxturna), es solo para la pérdida de visión causada por alteraciones en las dos copias de *RPE65*. No ayuda con la dificultad para ver de noche que muchas personas notan con la edad. El ensayo tampoco buscaba alargar la vida.

## Quién lo pagó

Spark Therapeutics fabrica el tratamiento. Financió el ensayo y ayudó a diseñarlo, a analizar los datos y a redactar el informe. {{< cite russell >}} También patrocinó el estudio de seguridad en Estados Unidos. {{< cite nagiel >}} Empleados de Spark dirigieron el estudio que puso a prueba el recorrido, y varios de sus autores habían solicitado una patente sobre la prueba. {{< cite chung >}}
