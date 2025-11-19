import { GenerationData } from '../types';

/**
 * Simulates one generation of genetic drift using binomial sampling.
 * In a finite population of size N, there are 2N gene copies.
 * However, for simplicity in this visualizer, we often model N individuals
 * each having 1 relevant locus, or treat N as the number of alleles if haploid.
 * 
 * To keep it standard for diploid intro simulations:
 * We usually say Population N means 2N alleles.
 * BUT, to make the visualizer 1-to-1 (1 dot = 1 individual), 
 * we will simplify and treat it as N haploid individuals or 
 * just track allele counts directly in a pool of N.
 */
export const simulateNextGeneration = (
  currentFreq: number,
  populationSize: number
): number => {
  // Binomial sampling:
  // We need to draw 'populationSize' new alleles.
  // The probability of drawing Allele A is 'currentFreq'.
  
  let countA = 0;
  for (let i = 0; i < populationSize; i++) {
    if (Math.random() < currentFreq) {
      countA++;
    }
  }
  
  return countA / populationSize;
};

export const generateInitialPopulation = (size: number, freqA: number): ('A' | 'B')[] => {
  const countA = Math.round(size * freqA);
  const population: ('A' | 'B')[] = [];
  
  for (let i = 0; i < countA; i++) population.push('A');
  for (let i = countA; i < size; i++) population.push('B');
  
  // Shuffle
  for (let i = population.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [population[i], population[j]] = [population[j], population[i]];
  }
  
  return population;
};
