#!/usr/bin/env python3
"""1,000 German Credit loans, each with the risk my Bayesian network gave it without having seen it.

The 200 locked test loans are scored by the final model, fitted on the other 800. Each of those 800 is
scored by a model fitted without it (the first repeat of the project's own five folds). The final model's
whole answer is written too, since default depends on just two facts.
Run it with the loan project's own Python, from the site's folder.

    <loan project>/.venv/bin/python scripts/data/loans.py <loan project>       writes static/data/loans.json

Data: Statlog (German Credit Data), Hans Hofmann, UCI Machine Learning Repository, CC BY 4.0.
"""
import json
import os
import sys

import numpy as np

SITE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROJECT = os.path.abspath(os.path.expanduser(sys.argv[1]))
sys.path.insert(0, PROJECT)
from loandefault.data import load_german, load_split                    # noqa: E402
from loandefault.evaluate import make_folds                             # noqa: E402
from loandefault.network import NetworkModel                            # noqa: E402
from loandefault.ordering import ORDER, make_order_rule                 # noqa: E402
from loandefault.search import RULES_WEIGHT, make_search                # noqa: E402

PURPOSE = dict(A40='a new car', A41='a used car', A42='furniture', A43='a radio or TV', A44='appliances', A45='repairs',
               A46='education', A47='a holiday', A48='retraining', A49='a business', A410='something else')

X, y = load_german(PROJECT + '/data/german.data')
train, test = load_split(PROJECT + '/data/german_split.json')
x, yt = X.iloc[train].reset_index(drop=True), y.iloc[train].reset_index(drop=True)


def model():
    return NetworkModel(5, make_search(make_order_rule(ORDER), RULES_WEIGHT))


def risk_of(m, rows):
    p = np.array(m.predict_proba(rows) if hasattr(m, 'predict_proba') else m.predict(rows))
    return p[:, 1] if p.ndim == 2 else p


risk, held = np.zeros(1000), np.zeros(1000, int)
for fit, score in make_folds(yt)[:5]:
    risk[train[score]] = risk_of(model().fit(x.iloc[fit], yt.iloc[fit]), x.iloc[score])
final = model().fit(x, yt)
risk[test], held[test] = risk_of(final, X.iloc[test]), 1

net = final.net                                     # its answer for each account status and loan length
assert net.parents['default'] == ['checking_status', 'duration_months']
answers = [[round((net.counts['default'].get(((a, m), '1'), 0) + 1) / (net.totals['default'][a, m] + 2), 3) for m in '01234'] for a in ('A11', 'A12', 'A13', 'A14')]

rows = [line.split() for line in open(PROJECT + '/data/german.data')]
kinds = list(PURPOSE)
out = dict(risk=[round(float(round(r, 4)) * 1000) for r in risk], bad=''.join(str(v) for v in y.to_numpy()), test=''.join(str(v) for v in held),
           months=[int(r[1]) for r in rows], amount=[int(r[4]) for r in rows], account=''.join(r[0][2] for r in rows),
           purpose=[kinds.index(r[3]) for r in rows], purposes=list(PURPOSE.values()), answers=answers)
with open(SITE + '/static/data/loans.json', 'w') as f:
    json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
print(len(rows), 'loans,', int(y.sum()), 'defaulted, risks from', round(risk.min(), 3), 'to', round(risk.max(), 3))
