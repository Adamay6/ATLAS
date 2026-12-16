"""Banc de choix bilingue, distinct des tests d'extraction."""

import json
from time import perf_counter

import numpy as np
from language import SPECS, Encoder, available

# Chaque paire décrit la même mission en deux langues. Les autres sont les distracteurs.
pairs = [
    (
        "Déployer et surveiller des modèles en production",
        "Operate predictive services and monitor model drift",
    ),
    ("Accueillir les visiteurs et répondre au téléphone", "Answer calls at a hotel reception desk"),
    (
        "Optimiser des requêtes dans un entrepôt de données",
        "Improve query performance in the analytics warehouse",
    ),
    ("Concevoir les maquettes d'une application mobile", "Prototype smartphone user interfaces"),
    ("Classer des images par réseau neuronal", "Train a vision classifier using deep learning"),
    ("Faire du tutorat en algèbre pour des étudiants", "Teach linear algebra to undergraduates"),
    ("Analyser le sentiment des avis clients", "Detect opinions in product reviews"),
    ("Réapprovisionner les rayons en magasin", "Restock supermarket shelves"),
    ("Prévoir les ventes avec des séries temporelles", "Forecast weekly retail demand"),
    ("Administrer une infrastructure de calcul distribué", "Maintain a cluster of compute nodes"),
    ("Gérer le suivi des candidatures en entreprise", "Track applicants in a recruiting team"),
    ("Développer une API de paiement", "Build endpoints for card transactions"),
]


def compare():
    results = {}
    for key in available():
        a = perf_counter()
        enc = Encoder(key)
        b = perf_counter()
        x, y = (enc.encode(list(side)) for side in zip(*pairs))
        matrix = x @ y.T
        ranks = [1 + int(np.sum(row > row[i])) for i, row in enumerate(matrix)]
        results[key] = dict(
            revision=SPECS[key][1],
            n=len(pairs),
            loadMs=round((b - a) * 1000, 1),
            encodeMs=round((perf_counter() - b) * 1000, 1),
            ranks=ranks,
            top1=float(np.mean(np.array(ranks) == 1)),
            mrr=float(np.mean(1 / np.array(ranks))),
            margin=float(
                np.mean(np.diag(matrix) - np.max(matrix - 3 * np.eye(len(pairs)), axis=1))
            ),
        )
    return results


if __name__ == "__main__":
    print(json.dumps(compare(), indent=2))
