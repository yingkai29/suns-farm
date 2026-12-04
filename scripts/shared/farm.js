'use strict';

const { projects, timeline, profile } = window.farmContent;
const $ = (selector, root = document) => root.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function button(text, className) {
  const element = make('button', text, className);
  element.type = 'button';
  return element;
}

function illustration(source, alt) {
  const image = make('img');
  image.src = source;
  image.alt = alt;
  image.decoding = 'async';
  return image;
}

const projectDialog = $('#project');
let lastOpener;

document.querySelectorAll('.scene, .room').forEach(node => node.classList.add('traced','is-in-view'));
