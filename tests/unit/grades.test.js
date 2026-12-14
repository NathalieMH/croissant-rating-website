import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRADES, gradeValue, displayGrade, normalizeGrade, gradeMark, gradeTone } from '../../assets/js/shared/grades.js';

test('numeric values: plus subtracts 0.3, minus adds 0.3', () => {
  assert.equal(gradeValue('1+'), 0.7);
  assert.equal(gradeValue('1'), 1);
  assert.equal(gradeValue('1-'), 1.3);
  assert.equal(gradeValue('5-'), 5.3);
  assert.equal(gradeValue('6'), 6);
});

test('grade list is strictly ordered best to worst', () => {
  const values = GRADES.map(gradeValue);
  assert.deepEqual([...values].sort((a, b) => a - b), values);
  assert.equal(GRADES.length, 16);
});

test('display uses a true minus sign', () => {
  assert.equal(displayGrade('1-'), '1−');
  assert.equal(normalizeGrade('2−'), '2-');
  assert.equal(normalizeGrade('7'), null);
  assert.equal(normalizeGrade('6+'), null);
});

test('marks and tones follow the icon system', () => {
  assert.equal(gradeMark('1+'), 'grade-1plus');
  assert.equal(gradeMark('2-'), 'grade-2');
  assert.equal(gradeMark('4+'), 'grade-4');
  assert.equal(gradeMark('5'), null);
  assert.equal(gradeTone('2-'), 'red');
  assert.equal(gradeTone('3+'), 'navy');
  assert.equal(gradeTone('6'), 'gray');
});
