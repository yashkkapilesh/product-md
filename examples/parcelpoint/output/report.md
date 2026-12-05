## One error from product.md-ready

6 of 7 cards filed in product/, 4 of 46 fields blank, driver.md missing. Ready means 80 or more and no errors.

**Readiness 91/100** · 1 error, 8 warnings

| Card | File | Filled | Blank |
| --- | --- | ---: | --- |
| Parcelpoint | `product/product.md` | 10/10 | - |
| Strategy | `product/strategy.md` | 7/7 | - |
| Metrics | `product/metrics.yaml` | 7/9 | Targets, Sources |
| Independent store owner | `product/personas/store-owner.md` | 8/8 | - |
| Operations manager | `product/personas/ops-manager.md` | 7/8 | Quotes |
| driver | `product/personas/driver.md` | not filed | - |
| Decisions | `product/decisions/` | 3/4 | Complete |

| Part | Weight | Complete | Points |
| --- | ---: | ---: | ---: |
| `product.md` | 30 | 100% | 30 |
| `personas/` | 20 | 63% | 12.5 |
| `metrics.yaml` | 20 | 94% | 18.9 |
| `strategy.md` | 20 | 100% | 20 |
| `decisions/` | 10 | 97% | 9.7 |

### Findings

| Where | Rule | Problem | Fix |
| --- | --- | --- | --- |
| `product/metrics.yaml:40` | error PMD008 | metric Checkout_Coverage: id "Checkout_Coverage" is not kebab-case. | Use lower-case words joined by hyphens, e.g. checkout-coverage. |
| `product/decisions/0003-overnight-route-planning.md:1` | warning PMD006 | Blank: ## Consequences. | Fill it in; see SPEC.md (Decision) for what goes there. |
| `product/decisions/0003-overnight-route-planning.md:6` | warning PMD013 | owner "Maya Okafor" looks like a person. | Use the role instead, e.g. "Group PM". |
| `product/metrics.yaml:32` | warning PMD006 | metric slot-oversell-rate has no source. | Fill in the blank fields. |
| `product/metrics.yaml:40` | warning PMD006 | metric Checkout_Coverage has no target. | Add a target for this horizon, so agents can tell good from bad. |
| `product/personas/ops-manager.md:1` | warning PMD006 | Blank: ## Quotes. | Fill it in; see SPEC.md (Persona) for what goes there. |
| `product/product.md:7` | warning PMD007 | Persona "driver" is listed but personas/driver.md is not filed. | Run product-md init --only personas --persona driver, or remove it from the list. |
| `product/strategy.md:14` | warning PMD009 | Bet "Saturday capacity" names no metric. | End the bullet with "(metric: &lt;id>)" using an id from metrics.yaml. |
| `product/strategy.md:14` | warning PMD009 | Bet "Checkout everywhere" points at metric "checkout-coverage", which is not in metrics.yaml. | Add "checkout-coverage" to metrics.yaml or fix the id. |

<sub>product-md 0.1.0 · Part of the PM tools family · github.com/yashkkapilesh/product-md</sub>
