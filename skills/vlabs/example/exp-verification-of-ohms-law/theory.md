## 1. Introduction

A resistor sold in a shop carries a marked value, but the value is a promise with a tolerance. This experiment finds the true value of an unmarked resistor by measurement. It also tests the assumption behind the marking: that one single number describes the resistor at every voltage used.

## 2. Principle

### 2.1 Potential difference, current and resistance

A supply maintains a potential difference between its terminals. When a closed conducting path joins them, charge flows. The rate of flow is the current.

The resistance of a component is defined by

**R = V / I**

where:

- V is the potential difference across the component, in volts (V);
- I is the current through it, in amperes (A);
- R is its resistance, in ohms (Ω), and 1 Ω = 1 V/A.

### 2.2 Ohm's law

For many materials, V is directly proportional to I over a wide range [1]. This is Ohm's law. It is an observed property of such materials, called ohmic, and not of everything that conducts. A diode, for example, conducts well in one direction only, so its ratio V / I changes with the voltage [1].

The definition R = V / I can be applied to any component at one instant. Ohm's law says something more: that R stays the same when V changes.

### 2.3 What the resistance depends on

For a uniform conductor,

**R = ρL / A**

where ρ is the resistivity of the material in Ω·m, L is the length in m, and A is the cross-sectional area in m<sup>2</sup> [1]. A longer conductor has a larger resistance and a thicker one has a smaller resistance.

Resistivity also changes with temperature. In metals it rises as the temperature rises [1]. The resistor turns electrical energy into heat at the rate P = I<sup>2</sup>R [1], so a large current can warm it and change the value being measured.

## 3. Apparatus

![Circuit diagram: supply, key, ammeter and resistor in one loop, voltmeter across the resistor](images/circuit-diagram.svg)

*Figure 1. The measuring circuit. The ammeter is part of the loop. The voltmeter is connected across the resistor.*

- **DC supply, 0 to 10 V:** sets the voltage. It switches off if the current exceeds 1 A.
- **Plug key:** opens and closes the loop.
- **Ammeter, 0 to 500 mA:** goes in series with the resistor, so that the same current passes through both. Its own resistance is very small [1]. A 500 mA fuse protects it.
- **Voltmeter, 0 to 20 V:** goes in parallel with the resistor, so that both have the same potential difference. Its own resistance is very large, so it takes almost no current [1].

An ammeter connected directly across the supply forms a short circuit because its resistance is so small. The fuse then melts. If a meter's leads are exchanged, its reading becomes negative.

## 4. Expected graph

![Graph of voltage against current: a straight line through the origin whose slope is the resistance, and a curved line for a non-ohmic component](images/vi-graph.svg)

*Figure 2. Schematic graph, not measured data. An ohmic resistor gives a straight line through the origin.*

Plot V on the vertical axis and I on the horizontal axis. If Ohm's law holds, the points lie on a straight line through the origin, and a steeper line means a larger resistance. A curve means that the component is not ohmic in this range.

## 5. Calculation

Choose two points far apart on the best straight line, (I₁, V₁) and (I₂, V₂). The slope is the resistance:

**R = (V₂ − V₁) / (I₂ − I₁)**

The current must be in amperes. A reading in mA is divided by 1000 first.

**Worked example.** A line passes through (20.0 mA, 1.64 V) and (95.0 mA, 7.79 V).

R = (7.79 V − 1.64 V) / (0.0950 A − 0.0200 A) = 6.15 V / 0.0750 A = 82.0 Ω

The slope of many readings is better than a single ratio V / I, because the scatter of single readings partly cancels, and a constant zero error in a meter does not change the slope.

## 6. Limits and sources of error

- **Heating:** keep the key closed only while taking readings.
- **Meter resistance:** in Figure 1 the ammeter also carries the very small voltmeter current, so the measured current is slightly too large. The error is negligible while the voltmeter's resistance is far larger than R.
- **Scatter:** the last digits of both meters vary a little. Take at least five readings spread over the whole range.

The simulation treats the resistor as ideal: it does not warm up. The supply and the ammeter each have an internal resistance of 0.5 Ω, and the voltmeter has 10 MΩ.

## 7. Reference

1. S. J. Ling, J. Sanny and W. Moebs, *University Physics Volume 2*, OpenStax, 2016, Sections 9.3 to 9.5 and 10.4. https://openstax.org/details/books/university-physics-volume-2
