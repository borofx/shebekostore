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
 * @param {HTMLElement} card
 * @param {{ title: string, values: Record<string, unknown> } | undefined} product
 * @param {Array<{ label: string, key: string, unit: string | null }>} criteria
 * @param {string} missingValueMessage
 */
function renderProductCard(card, product, criteria, missingValueMessage) {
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

    const hasNumber = typeof value === 'number' && Number.isFinite(value);
    const hasText = typeof value === 'string' && value.trim() !== '';

    if (hasNumber || hasText) {
      let displayedValue = String(value);

      if (criterion.unit) {
        displayedValue += ` ${criterion.unit}`;
      }

      valueElement.textContent = displayedValue;
    } else {
      valueElement.textContent = missingValueMessage;
    }

    valuesList.append(label, valueElement);
  }

  card.hidden = false;
}

class ProductComparison extends HTMLElement {
  connectedCallback() {
    const missingValueMessage = this.dataset.missingValue ?? '';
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
      !(productOneSelect instanceof HTMLSelectElement) ||
      !(productTwoSelect instanceof HTMLSelectElement) ||
      !(productOneSearchInput instanceof HTMLInputElement) ||
      !(productTwoSearchInput instanceof HTMLInputElement) ||
      !(noResultsMessage instanceof HTMLElement) ||
      !(productTwoNoResultsMessage instanceof HTMLElement) ||
      !(productOneCard instanceof HTMLElement) ||
      !(productTwoCard instanceof HTMLElement)
    ) return;

    renderProductCard(productOneCard, undefined, [], missingValueMessage);
    renderProductCard(productTwoCard, undefined, [], missingValueMessage);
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

    let comparisonData;
    try {
      comparisonData = JSON.parse(comparisonDataScript?.textContent ?? '');
    } catch {
      return;
    }

    if (
      !Array.isArray(comparisonData?.products) ||
      !Array.isArray(comparisonData?.criteria)
    ) {
      return;
    }

    for (const criterion of comparisonData.criteria) {
      if (
        typeof criterion?.label !== 'string' ||
        typeof criterion?.key !== 'string' ||
        (criterion.unit !== null && typeof criterion.unit !== 'string')
      ) {
        return;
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
        return;
      }
    }

    /** @type {Array<{id: number,title: string,type: string, values: Record<string, unknown>}>} */
    const products = comparisonData.products;
    /** @type {Array<{label: string, key: string, unit: string | null}>} */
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

      renderProductCard(productOneCard, productOne, criteria, missingValueMessage);
      renderProductCard(productTwoCard, productTwo, criteria, missingValueMessage);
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