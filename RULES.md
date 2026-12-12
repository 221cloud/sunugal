# Sunugal : règles du jeu

Jeu de quiz mobile sur la culture, les langues et les régions du Sénégal. Expo + React Native, TypeScript, tout en local (AsyncStorage). Interface en français et en wolof (textes wolof « à vérifier »). Les étoiles s'appellent « cauris » (« pitaaw » en wolof).

## Progression
- Un défi du jour : 5 questions tirées des régions débloquées, les non-vues d'abord. Prochain défi le lendemain.
- 10 cauris par bonne réponse, une seule fois par question.
- En cas d'erreur, on ne montre ni la bonne réponse ni l'explication.
- « Rejouer » : uniquement les questions ratées du jour, choix mélangés, jusqu'à la bonne réponse, 10 cauris chacune. L'explication s'affiche après la réussite. Il disparaît s'il n'y a rien à rattraper.
- Une région se débloque quand le total de cauris atteint 50 × (numéro − 1). Les 14 régions du Sénégal.
- Après la 14e région : écran de félicitations, puis « Défi infini » (5 questions de toutes les régions, série de jours, badges à 7, 30 et 100 jours).

## Règles de travail
- Une modification à la fois, avec des tests, puis déploiement GitHub Pages.
- Les questions sont dans data/questions.json, marquées « à vérifier » tant qu'elles ne sont pas relues.
- Ne rien ajouter qui n'est pas demandé.