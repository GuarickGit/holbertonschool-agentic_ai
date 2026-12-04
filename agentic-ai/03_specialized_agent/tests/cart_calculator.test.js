const { calculateTotal } = require('../src/cart_calculator');

describe('calculateTotal', () => {
    describe('empty or invalid cart', () => {
        it('should_return_zero_when_cart_is_empty', () => {
            // Arrange
            const items = [];

            // Act
            const result = calculateTotal(items);

            // Assert
            expect(result).toBe(0);
        });

        it.each([
            ['undefined', undefined],
            ['null', null],
            ['a_string', 'not-an-array'],
            ['a_number', 42],
            ['a_plain_object', { price: 10, quantity: 1 }],
            ['an_array_like_object', { 0: { price: 10, quantity: 1 }, length: 1 }],
        ])('should_return_zero_when_items_is_%s', (_label, items) => {
            // Arrange
            const taxRate = 0.2;

            // Act
            const result = calculateTotal(items, taxRate);

            // Assert
            expect(result).toBe(0);
        });

        it('should_return_zero_when_cart_is_empty_even_with_negative_discount', () => {
            // Arrange
            const items = [];
            const taxRate = 0.2;
            const discount = -50;

            // Act
            const result = calculateTotal(items, taxRate, discount);

            // Assert
            expect(result).toBe(0);
        });
    });

    describe('subtotal computation', () => {
        it('should_multiply_price_by_quantity_when_cart_has_single_item', () => {
            // Arrange
            const items = [{ price: 10, quantity: 3 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(30);
        });

        it('should_sum_all_lines_when_cart_has_multiple_items', () => {
            // Arrange
            const items = [
                { price: 10, quantity: 2 },
                { price: 5.5, quantity: 3 },
                { price: 0.99, quantity: 1 },
            ];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(37.49);
        });

        it('should_apply_default_tax_to_sum_when_cart_has_multiple_items', () => {
            // Arrange
            const items = [
                { price: 10, quantity: 2 },
                { price: 5.5, quantity: 3 },
                { price: 0.99, quantity: 1 },
            ];

            // Act
            const result = calculateTotal(items);

            // Assert
            expect(result).toBe(44.99);
        });

        it('should_ignore_extra_properties_when_items_contain_unknown_fields', () => {
            // Arrange
            const items = [{ id: 'sku-1', name: 'Book', price: 12, quantity: 2, weight: 0.4 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(24);
        });

        it('should_return_zero_when_all_items_have_zero_price', () => {
            // Arrange
            const items = [{ price: 0, quantity: 5 }, { price: 0, quantity: 1 }];

            // Act
            const result = calculateTotal(items);

            // Assert
            expect(result).toBe(0);
        });
    });

    describe('item sanitization', () => {
        it('should_treat_price_as_zero_when_price_is_negative', () => {
            // Arrange
            const items = [{ price: -5, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(0);
        });

        it('should_not_reduce_other_lines_when_one_item_has_negative_price', () => {
            // Arrange
            const items = [{ price: 10, quantity: 2 }, { price: -5, quantity: 3 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(20);
        });

        it('should_treat_quantity_as_zero_when_quantity_is_negative', () => {
            // Arrange
            const items = [{ price: 10, quantity: -2 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(0);
        });

        it('should_treat_price_as_zero_when_price_is_missing', () => {
            // Arrange
            const items = [{ quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(0);
        });

        it('should_treat_price_as_zero_when_price_is_null', () => {
            // Arrange
            const items = [{ price: null, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(0);
        });

        it('should_treat_price_as_zero_when_price_is_nan', () => {
            // Arrange
            const items = [{ price: NaN, quantity: 1 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(0);
        });

        it('should_default_quantity_to_one_when_quantity_is_missing', () => {
            // Arrange
            const items = [{ price: 7 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(7);
        });

        it('should_default_quantity_to_one_when_quantity_is_null', () => {
            // Arrange
            const items = [{ price: 7, quantity: null }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(7);
        });

        it('should_coerce_values_when_price_and_quantity_are_numeric_strings', () => {
            // Arrange
            const items = [{ price: '10', quantity: '2' }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(20);
        });
    });

    describe('tax handling', () => {
        it('should_apply_twenty_percent_tax_when_tax_rate_is_omitted', () => {
            // Arrange
            const items = [{ price: 100, quantity: 1 }];

            // Act
            const result = calculateTotal(items);

            // Assert
            expect(result).toBe(120);
        });

        it('should_apply_twenty_percent_tax_when_tax_rate_is_explicitly_undefined', () => {
            // Arrange
            const items = [{ price: 100, quantity: 1 }];

            // Act
            const result = calculateTotal(items, undefined, 0);

            // Assert
            expect(result).toBe(120);
        });

        it('should_return_subtotal_unchanged_when_tax_rate_is_zero', () => {
            // Arrange
            const items = [{ price: 100, quantity: 1 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(100);
        });

        it('should_apply_custom_rate_when_tax_rate_is_ten_percent', () => {
            // Arrange
            const items = [{ price: 50, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0.1);

            // Assert
            expect(result).toBe(110);
        });

        it('should_apply_custom_rate_when_tax_rate_is_reduced_rate', () => {
            // Arrange
            const items = [{ price: 19.99, quantity: 1 }];

            // Act
            const result = calculateTotal(items, 0.055);

            // Assert
            expect(result).toBe(21.09);
        });

        it('should_double_subtotal_when_tax_rate_is_one_hundred_percent', () => {
            // Arrange
            const items = [{ price: 25, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 1);

            // Assert
            expect(result).toBe(100);
        });
    });

    describe('discount handling', () => {
        it('should_apply_no_discount_when_discount_is_omitted', () => {
            // Arrange
            const items = [{ price: 50, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0.2);

            // Assert
            expect(result).toBe(120);
        });

        it('should_subtract_discount_when_tax_rate_is_zero', () => {
            // Arrange
            const items = [{ price: 50, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0, 15);

            // Assert
            expect(result).toBe(85);
        });

        it('should_apply_discount_before_tax_when_both_are_provided', () => {
            // Arrange
            const items = [{ price: 50, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0.2, 10);

            // Assert
            expect(result).toBe(108);
        });

        it('should_return_zero_when_discount_equals_subtotal', () => {
            // Arrange
            const items = [{ price: 50, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0.2, 100);

            // Assert
            expect(result).toBe(0);
        });

        it('should_return_zero_when_discount_exceeds_subtotal', () => {
            // Arrange
            const items = [{ price: 50, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0.2, 150);

            // Assert
            expect(result).toBe(0);
        });

        it('should_apply_no_discount_when_discount_is_null', () => {
            // Arrange
            const items = [{ price: 50, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0.2, null);

            // Assert
            expect(result).toBe(120);
        });
    });

    describe('rounding', () => {
        it('should_round_to_two_decimals_when_total_has_more_decimals', () => {
            // Arrange
            const items = [{ price: 9.99, quantity: 3 }];

            // Act
            const result = calculateTotal(items, 0.2);

            // Assert
            expect(result).toBe(35.96);
        });

        it('should_round_half_up_when_third_decimal_is_exactly_five', () => {
            // Arrange
            const items = [{ price: 0.125, quantity: 1 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(0.13);
        });

        it('should_hide_float_artifacts_when_summing_decimal_prices', () => {
            // Arrange
            const items = [{ price: 0.1, quantity: 3 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(0.3);
        });

        it('should_return_integer_unchanged_when_total_has_no_decimals', () => {
            // Arrange
            const items = [{ price: 40, quantity: 3 }];

            // Act
            const result = calculateTotal(items, 0.25);

            // Assert
            expect(result).toBe(150);
        });
    });

    describe('purity', () => {
        it('should_not_mutate_items_when_computing_total', () => {
            // Arrange
            const items = [{ price: 10, quantity: 2 }, { price: -5 }, { quantity: 0 }];
            const snapshot = structuredClone(items);

            // Act
            calculateTotal(items, 0.2, 5);

            // Assert
            expect(items).toEqual(snapshot);
        });

        it('should_return_same_total_when_called_twice_with_same_input', () => {
            // Arrange
            const items = [{ price: 12.34, quantity: 3 }];
            const firstResult = calculateTotal(items, 0.2, 1);

            // Act
            const secondResult = calculateTotal(items, 0.2, 1);

            // Assert
            expect(secondResult).toBe(firstResult);
        });
    });

    /*
     * Comportements legacy figés (tests de caractérisation).
     * Ces cas documentent le comportement ACTUEL de src/cart_calculator.js,
     * qui est suspect d'un point de vue métier. Ils servent de filet de
     * sécurité avant migration : toute correction devra mettre à jour ces
     * tests de façon explicite et volontaire.
     */
    describe('legacy behavior (known anomalies)', () => {
        it('should_bill_one_unit_when_quantity_is_zero', () => {
            // Arrange
            const items = [{ price: 10, quantity: 0 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(10);
        });

        it('should_bill_one_unit_when_quantity_is_nan', () => {
            // Arrange
            const items = [{ price: 10, quantity: NaN }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(10);
        });

        it('should_accept_fractional_quantity_when_quantity_is_not_an_integer', () => {
            // Arrange
            const items = [{ price: 10, quantity: 1.5 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(15);
        });

        it('should_increase_total_when_discount_is_negative', () => {
            // Arrange
            const items = [{ price: 100, quantity: 1 }];

            // Act
            const result = calculateTotal(items, 0, -5);

            // Assert
            expect(result).toBe(105);
        });

        it('should_coerce_discount_when_discount_is_numeric_string', () => {
            // Arrange
            const items = [{ price: 50, quantity: 2 }];

            // Act
            const result = calculateTotal(items, 0, '10');

            // Assert
            expect(result).toBe(90);
        });

        it('should_reduce_total_when_tax_rate_is_negative', () => {
            // Arrange
            const items = [{ price: 100, quantity: 1 }];

            // Act
            const result = calculateTotal(items, -0.2);

            // Assert
            expect(result).toBe(80);
        });

        it('should_return_negative_total_when_tax_rate_is_below_minus_one', () => {
            // Arrange
            const items = [{ price: 100, quantity: 1 }];

            // Act
            const result = calculateTotal(items, -1.5);

            // Assert
            expect(result).toBe(-50);
        });

        it('should_apply_no_tax_when_tax_rate_is_null', () => {
            // Arrange
            const items = [{ price: 100, quantity: 1 }];

            // Act
            const result = calculateTotal(items, null);

            // Assert
            expect(result).toBe(100);
        });

        it('should_return_nan_when_price_is_non_numeric_string', () => {
            // Arrange
            const items = [{ price: 'abc', quantity: 1 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBeNaN();
        });

        it('should_return_infinity_when_price_is_infinite', () => {
            // Arrange
            const items = [{ price: Infinity, quantity: 1 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(Infinity);
        });

        it('should_round_down_when_price_is_1_005_due_to_float_precision', () => {
            // Arrange
            const items = [{ price: 1.005, quantity: 1 }];

            // Act
            const result = calculateTotal(items, 0);

            // Assert
            expect(result).toBe(1);
        });

        it('should_throw_type_error_when_cart_contains_null_item', () => {
            // Arrange
            const items = [{ price: 10, quantity: 1 }, null];

            // Act
            const act = () => calculateTotal(items);

            // Assert
            expect(act).toThrow(TypeError);
        });

        it('should_throw_type_error_when_cart_contains_undefined_item', () => {
            // Arrange
            const items = [undefined];

            // Act
            const act = () => calculateTotal(items);

            // Assert
            expect(act).toThrow(TypeError);
        });
    });
});
