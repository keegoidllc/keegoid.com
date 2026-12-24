+++
title = "Find the Door"
description = "A gene therapy, a dark room and one door. Watch the four-minute film, then see what the trial found, what went wrong and what it couldn’t show."
date = 2026-12-22T09:00:00-08:00
draft = false
layout = "film"
landing = true
outputs = ["HTML"]
content_offer = "reserved"
film_guide = "daily"
themes = ["vision", "gene therapy", "what a test can miss"]

question = "The room is dark. Can you find the door?"
intro = "Some people are born with both copies of one gene broken. When the light drops, they lose the room. Jesse builds Lara a model of the test that a gene therapy had to pass."
video = "find-the-door-v2-1080p.mp4"
seconds = 246
chapters = [
  { at = 0, title = "The dark room" },
  { at = 34, title = "The course" },
  { at = 58, title = "Twenty and nine" },
  { at = 72, title = "One lux" },
  { at = 102, title = "What could be wrong" },
  { at = 146, title = "The risks" },
  { at = 179, title = "The nine" },
  { at = 217, title = "The dark again" },
]

[counts.one-lux]
title = "Who passed at one lux?"
groups = [
  { label = "Treated right away", hit = 13, of = 20 },
  { label = "Waited a year", hit = 0, of = 9 },
]
note = "Each circle is one person tested after a year. One treated person had also passed at one lux before surgery, which came to light later, so we can’t call all 13 new successes. Leaving that person out didn’t change the results."

[[sources]]
id = "russell"
title = "The randomized trial, results at one year"
detail = "Russell et al. · The Lancet · 2017"
url = "https://pubmed.ncbi.nlm.nih.gov/28712537/"
[[sources]]
id = "fda"
title = "The FDA’s clinical review"
detail = "FDA · 2017 · PDF pp. 44, 47, 55, 64, 71–72 and 75"
url = "https://www.fda.gov/media/110606/download#page=71"
[[sources]]
id = "maguire2019"
title = "The nine, one year after their own treatment"
detail = "Maguire et al. · Ophthalmology · 2019"
url = "https://pubmed.ncbi.nlm.nih.gov/31443789/"
[[sources]]
id = "maguire2021"
title = "Follow-up at three and four years"
detail = "Maguire et al. · Ophthalmology · 2021"
url = "https://pubmed.ncbi.nlm.nih.gov/33798654/"
[[sources]]
id = "nagiel"
title = "US safety study of 87 patients"
detail = "Nagiel et al. · Ophthalmology · 2026"
url = "https://pubmed.ncbi.nlm.nih.gov/42486371/"
[[sources]]
id = "bonn"
title = "Tissue loss in a second group of patients"
detail = "Sassen et al. · Ophthalmologica · 2026"
url = "https://pubmed.ncbi.nlm.nih.gov/41379738/"
[[sources]]
id = "chung"
title = "How the course itself was tested"
detail = "Chung et al. · 2018 · Free full text"
url = "https://pmc.ncbi.nlm.nih.gov/articles/PMC5764825/"
+++

## What the trial found

The gene is called *RPE65*. To qualify, people needed changes in both copies of it and enough living retinal cells for the therapy to work on. They also had to fail the course at its dimmest setting, one lux, which is about the light of a moonless summer night. {{< cite russell fda >}}

Thirty-one people joined, aged 4 to 44. Chance put 21 in the group treated right away and 10 in the group that waited a year. One person left each group before treatment, which is why the film counts 20 and nine. {{< cite russell >}}

The course was five feet by ten. People followed arrows around obstacles to a door. Passing meant fewer than four errors in three minutes or less. The researchers used 12 layouts, so remembering the last one wouldn’t help much. {{< cite russell >}}

{{< counts one-lux >}}

The main question was how many settings dimmer each person could manage after a year, using both eyes. The first plan also added in each eye’s own score. That changed during the trial, before the data were analyzed. There were seven settings, from 400 lux down to one. The treated group gained 1.8 on average and the waiting group gained 0.2. That’s a difference of 1.6 settings (95% confidence interval 0.72 to 2.41, p = 0.0013). It covers all 31 people. The two who left early were scored as no change. {{< cite russell fda >}}

## What happened to the nine

All nine were treated once their year was up. A year later they could manage 2.1 settings dimmer on average. The first 20 had gained 1.9 at the same point. {{< cite maguire2019 >}}

The gains held. At year three the nine were still 2.4 settings ahead of where they started. At year four the first group was 1.7 ahead. {{< cite maguire2021 >}} By then everyone had been treated, so there was no untreated group left to compare them with.

One of the nine was a 19-year-old woman. The injection thinned the center of her retina, and she permanently lost central vision in one eye. After treatment she could also walk by herself at night, which she couldn’t do before. The FDA’s reviewer noted that this lasted despite the loss. {{< cite fda >}}

## What went wrong

**Permanent vision loss.** It happened to 2 of the 41 people treated in this trial and an earlier one, in one eye each. The woman above was one. The other was a man in the earlier trial. He had an eye infection, then lasting high pressure that damaged his optic nerve. {{< cite fda >}}

**Problems in the first year.** Of the 20 people treated right away, four had raised eye pressure, three developed cataracts and two had retinal tears. Most of these problems were mild. The raised pressure and the tears resolved. Two people still had cataracts at the end of the year. {{< cite russell >}}

**A later detachment.** One person in the first group had a retinal detachment at about year four. It affected that group’s eye-chart results. {{< cite maguire2021 >}}

**Lost tissue.** In a later US study, 24 of 87 patients developed atrophy or related changes at the back of the eye, usually within a year. Most cases were graded mild (80%) and the rest moderate. So far, eyes with and without the changes test about the same on average. Half the patients were followed for less than 3.7 years, and nobody in the study went untreated. {{< cite nagiel >}} Another group of patients had similar changes in 16 of 32 eyes. {{< cite bonn >}}

## What the trial couldn’t show

**How much was hope or practice.** There was no pretend surgery, so everyone knew whether they’d been treated. The people scoring the videos didn’t. Four of the nine who waited improved by at least one setting anyway. The two groups also didn’t start quite level. {{< cite russell fda >}}

**Whether people could read smaller letters.** The treated group gained 8.1 letters on the eye chart and the waiting group gained 1.6. That difference could be chance (p = 0.17). {{< cite russell >}}

**What changed at home.** Treated people reported less trouble with daily activities, but they knew they’d been treated. Evaluators visited homes too, though no formal analysis of those visits was planned. The FDA’s reviewer urged caution with both. {{< cite fda >}}

**Whether it helps anyone else.** The therapy, voretigene neparvovec (Luxturna), is only for vision loss caused by changes in both copies of *RPE65*. It won’t help with the trouble many people have seeing at night as they get older. The trial wasn’t about living longer, either.

## Who paid for it

Spark Therapeutics makes the treatment. It funded the trial and helped design it, analyze the data and write the report. {{< cite russell >}} It also sponsored the US safety study. {{< cite nagiel >}} Spark employees led the study that checked the course, and several of its authors had filed for a patent on the test. {{< cite chung >}}
