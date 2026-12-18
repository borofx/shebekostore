/**
 * @param {HTMLSelectElement} selectElement
 * @param {Array<{ id: number, title: string }>} products
 */

function populateProductSelect(selectElement, products) {
  for (const product of products) {
    const option = document.createElement('option');

    option.textContent = product.title;
    option.value = String(product.id);

    selectElement.append(option);
  }
}

/**
 * @typedef {object} Product
 * @property {number} id
 * @property {string} title
 * @property {string} type
 * @property {Record<string, unknown>} values
 */

/**
 * @typedef {object} Criterion
 * @property {string} label
 * @property {string} key
 * @property {string | null} unit
 * @property {'>' | '<'} comparison
 */

/** @param {unknown} value */
function getNumber(value) {
  if (typeof value === 'string' && value.trim() !== '') {
    value = Number(value);
  }

  if (typeof value !== 'number') return null;
  return Number.isFinite(value) ? value : null;
}

/**
 * @param {Product | undefined} productOne
 * @param {Product | undefined} productTwo
 * @param {Criterion[]} criteria
 */
function compareProducts(productOne, productTwo, criteria) {
  /** @type {{firstWins: Criterion[], secondWins: Criterion[], areComparable: boolean}} */
  const comparison = { firstWins: [], secondWins: [], areComparable: false };
  if (!productOne || !productTwo) return comparison;

  for (const criterion of criteria) {
    const first = getNumber(productOne.values[criterion.key]);
    const second = getNumber(productTwo.values[criterion.key]);
    if (first === null || second === null) continue;

    comparison.areComparable = true;
    if (first === second) continue;

    const higherIsBetter = criterion.comparison === '>';
    const firstIsBetter = higherIsBetter ? first > second : first < second;
    if (firstIsBetter) {
      comparison.firstWins.push(criterion);
    } else {
      comparison.secondWins.push(criterion);
    }
  }

  return comparison;
}

/**
 * @param {HTMLElement} card
 * @param {Product | undefined} product
 * @param {Criterion[]} criteria
 * @param {DOMStringMap} messages
 * @param {Criterion[]} [wins]
 */
function renderProductCard(card, product, criteria, messages, wins = []) {
  const title = card.querySelector('[data-product-title]');
  const valuesList = card.querySelector('[data-product-values]');

  if (
    !(title instanceof HTMLElement) ||
    !(valuesList instanceof HTMLElement)
  ) return;

  title.textContent = '';
  valuesList.replaceChildren();
  card.hidden = true;

  if (!product) return;

  title.textContent = product.title;

  for (const criterion of criteria) {
    const label = document.createElement('dt');
    const valueElement = document.createElement('dd');
    const value = product.values[criterion.key];

    label.textContent = criterion.label;

    if (value == null || (typeof value === 'string' && value.trim() === '')) {
      valueElement.textContent = messages.missingValue ?? '';
    } else if (getNumber(value) === null) {
      valueElement.textContent = messages.invalidValue ?? '';
    } else {
      let displayedValue = String(value);

      if (criterion.unit) {
        displayedValue += ` ${criterion.unit}`;
      }

      valueElement.textContent = displayedValue;
      if (wins.includes(criterion)) {
        const winner = document.createElement('strong');
        winner.textContent = messages.winner ?? '';
        valueElement.append(' — ', winner);
      }
    }

    valuesList.append(label, valueElement);
  }

  card.hidden = false;
}

class ProductComparison extends HTMLElement {
  connectedCallback() {
    const messages = this.dataset;
    const result = this.querySelector('[data-comparison-result]');
    const productOneCard = this.querySelector('[data-product-card-one]');
    const productTwoCard = this.querySelector('[data-product-card-two]');
    const productOneSelect = this.querySelector('select[data-product-one]');
    const productTwoSelect = this.querySelector('select[data-product-two]');
    const comparisonDataScript = this.querySelector('script[type="application/json"]');
    const productOneSearchInput = this.querySelector('input[data-search-one]');
    const productTwoSearchInput = this.querySelector('input[data-search-two]');
    const noResultsMessage = this.querySelector('[data-no-results]');
    const productTwoNoResultsMessage = this.querySelector('[data-no-results-two]');
    if (
      !(result instanceof HTMLElement) ||
      !(productOneSelect instanceof HTMLSelectElement) ||
      !(productTwoSelect instanceof HTMLSelectElement) ||
      !(productOneSearchInput instanceof HTMLInputElement) ||
      !(productTwoSearchInput instanceof HTMLInputElement) ||
      !(noResultsMessage instanceof HTMLElement) ||
      !(productTwoNoResultsMessage instanceof HTMLElement) ||
      !(productOneCard instanceof HTMLElement) ||
      !(productTwoCard instanceof HTMLElement)
    ) return;

    renderProductCard(productOneCard, undefined, [], messages);
    renderProductCard(productTwoCard, undefined, [], messages);
    result.textContent = '';
    noResultsMessage.hidden = true;
    productOneSelect.replaceChildren();
    productOneSelect.disabled = true;
    productTwoSelect.replaceChildren();
    productTwoSelect.disabled = true;
    productOneSearchInput.disabled = true;
    productOneSearchInput.oninput = null;
    productTwoSearchInput.disabled = true;
    productTwoSearchInput.oninput = null;
    productOneSelect.onchange = null;
    productTwoSelect.onchange = null;
    productTwoNoResultsMessage.hidden = true;

    const showDataError = () => {
      result.textContent = messages.invalidData ?? '';
    };

    let comparisonData;
    try {
      comparisonData = JSON.parse(comparisonDataScript?.textContent ?? '');
    } catch {
      return showDataError();
    }

    if (
      !Array.isArray(comparisonData?.products) ||
      !Array.isArray(comparisonData?.criteria) ||
      comparisonData.criteria.length === 0
    ) {
      return showDataError();
    }

    for (const criterion of comparisonData.criteria) {
      if (
        typeof criterion?.label !== 'string' || !criterion.label.trim() ||
        typeof criterion?.key !== 'string' || !criterion.key.trim() ||
        (criterion.comparison !== '>' && criterion.comparison !== '<') ||
        (criterion.unit !== null && typeof criterion.unit !== 'string')
      ) {
        return showDataError();
      }
    }

    for (const product of comparisonData.products) {
      if (!Number.isSafeInteger(product?.id) ||
        typeof product?.title !== 'string' ||
        typeof product?.type !== 'string' ||
        product.values === null ||
        typeof product.values !== 'object' ||
        Array.isArray(product.values)
      ) {
        return showDataError();
      }
    }

    /** @type {Product[]} */
    const products = comparisonData.products;
    const criteria = comparisonData.criteria;
    productOneSearchInput.disabled = false;
    productOneSelect.disabled = products.length === 0;

    populateProductSelect(productOneSelect, products);

    const updateProductCards = () => {
      const productOne = products.find(
        product => String(product.id) === productOneSelect.value
      );

      const productTwo = products.find(
        product => String(product.id) === productTwoSelect.value
      );

      const comparison = compareProducts(productOne, productTwo, criteria);
      renderProductCard(productOneCard, productOne, criteria, messages, comparison.firstWins);
      renderProductCard(productTwoCard, productTwo, criteria, messages, comparison.secondWins);

      result.textContent = '';
      if (!productOne || !productTwo) return;

      const firstScore = comparison.firstWins.length;
      const secondScore = comparison.secondWins.length;
      if (!comparison.areComparable) {
        result.textContent = messages.noComparison ?? '';
      } else if (firstScore === secondScore) {
        result.textContent = `${messages.draw} (${firstScore}-${secondScore})`;
      } else if (firstScore > secondScore) {
        result.textContent = `${messages.winner}: ${productOne.title} (${firstScore}-${secondScore})`;
      } else {
        result.textContent = `${messages.winner}: ${productTwo.title} (${secondScore}-${firstScore})`;
      }
    };

    const updateProductTwoOptions = () => {
      const previousProductTwoId = productTwoSelect.value;
      const selectedProduct = products.find(
        product => String(product.id) === productOneSelect.value
      );

      productTwoSelect.replaceChildren();
      productTwoSelect.disabled = true;
      productTwoSearchInput.disabled = true;
      productTwoNoResultsMessage.hidden = true;

      if (!selectedProduct) {
        updateProductCards();
        return;
      }

      productTwoSearchInput.disabled = false;

      const compatibleProducts = products.filter(
        product => product.type === selectedProduct.type
      );
      const searchQuery = productTwoSearchInput.value.trim().toLowerCase();

      const matchingProducts = compatibleProducts.filter(
        product => product.title.toLowerCase().includes(searchQuery)
      );
      populateProductSelect(productTwoSelect, matchingProducts);
      const previousSelectionIsValid = matchingProducts.some(
        product => String(product.id) === previousProductTwoId
      );

      if (previousSelectionIsValid) {
        productTwoSelect.value = previousProductTwoId;
      } else {
        productTwoSelect.value = '';
      }

      productTwoSelect.disabled = matchingProducts.length === 0;
      productTwoNoResultsMessage.hidden =
        searchQuery === '' || matchingProducts.length > 0;
      updateProductCards();
    };
    productOneSelect.onchange = updateProductTwoOptions;
    productTwoSearchInput.oninput = updateProductTwoOptions;
    productTwoSelect.onchange = updateProductCards;
    updateProductTwoOptions();

    productOneSearchInput.oninput = () => {
      const searchQuery = productOneSearchInput.value.trim().toLowerCase();

      const matchingProducts = products.filter(
        product => product.title.toLowerCase().includes(searchQuery)
      );

      productOneSelect.replaceChildren();
      populateProductSelect(productOneSelect, matchingProducts);
      productOneSelect.disabled = matchingProducts.length === 0;
      noResultsMessage.hidden = (searchQuery === '' || matchingProducts.length > 0);
      updateProductTwoOptions();
    };
  }
}

if (!customElements.get('product-compare')) {
  customElements.define('product-compare', ProductComparison);
}