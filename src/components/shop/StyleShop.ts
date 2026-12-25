import Image from "next/image";
import Link from "next/link";
import styled, { css } from "styled-components";
import { ContentWrapper, thinBold } from "../../styles/globalStyledComponents";

// Shop styles: CSS variables from globals.css, square corners, little chrome.
// Breakpoints are hardcoded (CSS variables do not work in @media queries).

// Full width inside the centered page container, like the contact page
export const ShopWrapper = styled(ContentWrapper)`
  width: calc(90vw - 40px);
  max-width: 1600px;
  padding-top: 65px; /* header height; the shop bar adds its own space */
`;

// Row under the main nav: shop home on the left, cart on the right
export const ShopBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 20px 0 10px;
  margin-bottom: 30px;
  border-bottom: 1px solid var(--color-black);
  font-family: var(--font-roboto-light), sans-serif;
  font-size: 14px;
  text-transform: uppercase;

  a {
    text-underline-offset: 4px;
  }
  a[aria-current="page"] {
    text-decoration: underline;
  }
`;

export const PageTitle = styled.h1`
  ${thinBold}
  font-size: 20px;
  margin: 0 0 30px;
`;

export const Text = styled.p`
  font-size: 16px;
  line-height: 1.6;
  margin: 0 0 1em;
`;

export const Muted = styled.span`
  color: #555;
`;

// ---------------------------------------------------------------- overview

export const ProductGrid = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 50px 30px;

  @media (min-width: 521px) {
    grid-template-columns: repeat(2, 1fr);
  }
  @media (min-width: 992px) {
    grid-template-columns: repeat(3, 1fr);
  }
`;

export const CardLink = styled(Link)`
  display: block;
  color: var(--color-black);

  &:hover {
    opacity: 1;
  }
  &:hover img {
    opacity: 0.85;
  }
  &:focus-visible {
    outline: 2px solid var(--color-black);
    outline-offset: 4px;
  }
`;

// Square frame so cards of different shapes line up
export const CardImageFrame = styled.div`
  position: relative;
  aspect-ratio: 1 / 1;
  background: #f4f4f4;
`;

export const CardImage = styled(Image)`
  object-fit: contain;
  transition: opacity 0.2s;
`;

export const CardTitle = styled.h2`
  ${thinBold}
  font-size: 14px;
  line-height: 1.4;
  margin: 10px 0 2px;
`;

export const CardPrice = styled.p`
  font-size: 14px;
  margin: 0;
`;

// ---------------------------------------------------------------- product

export const ProductLayout = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 30px;

  @media (min-width: 821px) {
    grid-template-columns: minmax(0, 3fr) minmax(280px, 2fr);
    gap: 50px;
    align-items: start;
  }
`;

export const InfoColumn = styled.div`
  @media (min-width: 821px) {
    position: sticky;
    top: 90px;
  }
`;

export const ProductTitle = styled.h1`
  ${thinBold}
  font-size: 20px;
  line-height: 1.35;
  margin: 0 0 10px;
`;

export const Price = styled.p`
  font-size: 18px;
  margin: 0 0 25px;
`;

export const SizeFieldset = styled.fieldset`
  border: 0;
  margin: 0 0 20px;
  padding: 0;

  legend {
    font-size: 14px;
    text-transform: uppercase;
    margin-bottom: 10px;
    padding: 0;
  }
`;

export const SizeOption = styled.label<{ $checked: boolean }>`
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  margin-bottom: 8px;
  border: 1px solid ${({ $checked }) => ($checked ? "var(--color-black)" : "#ccc")};
  outline: ${({ $checked }) => ($checked ? "1px solid var(--color-black)" : "none")};
  cursor: pointer;
  font-size: 15px;

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }
  &:has(input:focus-visible) {
    outline: 2px solid var(--color-black);
    outline-offset: 2px;
  }
`;

export const Button = styled.button`
  display: inline-block;
  width: 100%;
  padding: 15px 20px;
  border: 1px solid var(--color-black);
  border-radius: 0;
  background: var(--color-black);
  color: var(--color-white);
  font-family: inherit;
  font-size: 14px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;

  &:hover:not(:disabled) {
    opacity: 0.85;
  }
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
  &:focus-visible {
    outline: 2px solid var(--color-black);
    outline-offset: 3px;
  }
`;

export const SecondaryButton = styled(Button)`
  background: var(--color-white);
  color: var(--color-black);
`;

export const Notice = styled.p`
  font-size: 14px;
  margin: 12px 0 0;
  min-height: 1.4em;

  a {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`;

export const Description = styled.div`
  margin-top: 35px;
  font-size: 15px;
  line-height: 1.6;

  p {
    margin: 0 0 1em;
  }
  ul {
    padding-left: 18px;
    margin: 0 0 1em;
  }
  li p {
    margin: 0;
  }
  a {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`;

// ---------------------------------------------------------------- cart

export const CartList = styled.ul`
  list-style: none;
  margin: 0 0 30px;
  padding: 0;
  border-top: 1px solid #ddd;
`;

export const CartRow = styled.li`
  display: grid;
  grid-template-columns: 80px 1fr auto;
  gap: 15px;
  align-items: center;
  padding: 15px 0;
  border-bottom: 1px solid #ddd;

  @media (min-width: 521px) {
    grid-template-columns: 110px 1fr auto;
    gap: 25px;
  }
`;

export const CartThumb = styled.div`
  position: relative;
  aspect-ratio: 1 / 1;
  background: #f4f4f4;
`;

export const CartInfo = styled.div`
  font-size: 15px;
  line-height: 1.4;

  h2 {
    ${thinBold}
    font-size: 14px;
    margin: 0 0 4px;
  }
  p {
    margin: 0;
  }
`;

export const QuantityControls = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
`;

// The − and + buttons next to the quantity
export const QuantityButton = styled.button`
  width: 30px;
  height: 30px;
  border: 1px solid #ccc;
  border-radius: 0;
  background: var(--color-white);
  color: var(--color-black);
  font-family: inherit;
  font-size: 16px;
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;

export const TextButton = styled.button`
  border: 0;
  padding: 0;
  margin-left: 8px;
  background: none;
  color: var(--color-black);
  font-family: inherit;
  font-size: 13px;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
`;

export const Totals = styled.dl`
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 6px 20px;
  max-width: 400px;
  margin: 0 0 25px auto;
  font-size: 15px;

  dt,
  dd {
    margin: 0;
  }
  dd {
    text-align: right;
  }
  .total {
    ${thinBold}
    font-size: 17px;
    padding-top: 8px;
    border-top: 1px solid var(--color-black);
  }
`;

export const CheckoutArea = styled.div`
  max-width: 400px;
  margin-left: auto;
`;

// ---------------------------------------------------------------- forms

export const Form = styled.form`
  max-width: 520px;
  display: flex;
  flex-direction: column;
  gap: 18px;
`;

export const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 14px;
  text-transform: uppercase;

  input,
  textarea {
    font-family: inherit;
    font-size: 16px;
    text-transform: none;
    padding: 10px 12px;
    border: 1px solid #aaa;
    border-radius: 0;
    color: var(--color-black);
    background: var(--color-white);
  }
  input:focus-visible,
  textarea:focus-visible {
    outline: 2px solid var(--color-black);
    outline-offset: 1px;
  }
`;

export const ButtonStack = styled.div`
  max-width: 520px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

// Hidden from people; bots fill it in
export const Honeypot = styled.div`
  position: absolute;
  left: -10000px;
  width: 1px;
  height: 1px;
  overflow: hidden;
`;

export const SummaryList = styled.dl`
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 6px 20px;
  font-size: 15px;
  margin: 0 0 25px;

  dt {
    text-transform: uppercase;
    font-size: 13px;
    padding-top: 2px;
  }
  dd {
    margin: 0;
    white-space: pre-wrap;
  }
`;

// Rich text pages (policies)
export const RichTextBody = styled.div`
  max-width: 760px;
  font-size: 16px;
  line-height: 1.65;

  h1,
  h2,
  h3,
  h4 {
    ${thinBold}
    font-size: 17px;
    margin: 1.8em 0 0.6em;
  }
  p {
    margin: 0 0 1em;
  }
  ul,
  ol {
    padding-left: 20px;
  }
  li p {
    margin: 0 0 0.3em;
  }
  a {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`;

// ---------------------------------------------------------------- product gallery

export const GalleryRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

// Square frame so the page does not jump between portrait and square images
export const GalleryMain = styled.div`
  position: relative;
  aspect-ratio: 1 / 1;
  background: #f4f4f4;
  touch-action: pan-y;
`;

export const GalleryImage = styled(Image)`
  object-fit: contain;
`;

const galleryArrow = css`
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  padding: 4px;
  border: 0;
  background: none;
  color: var(--color-black);
  cursor: pointer;
  opacity: 0.7;

  & svg {
    font-size: 44px;

    @media (min-width: 821px) {
      font-size: 52px;
    }
  }

  &:hover {
    opacity: 1;
  }
  &:focus-visible {
    outline: 2px solid var(--color-black);
    outline-offset: 2px;
    opacity: 1;
  }
`;

export const GalleryArrowBack = styled.button`
  ${galleryArrow}
  left: 4px;

  & svg {
    transform: scaleX(-1);
  }
`;

export const GalleryArrowForward = styled.button`
  ${galleryArrow}
  right: 4px;
`;

export const GalleryThumbs = styled.ul`
  list-style: none;
  margin: 0;
  padding: 2px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
`;

export const GalleryThumb = styled.button`
  position: relative;
  display: block;
  width: 64px;
  aspect-ratio: 1 / 1;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: #f4f4f4;
  cursor: pointer;
  opacity: 0.6;

  @media (min-width: 521px) {
    width: 84px;
  }

  &:hover {
    opacity: 1;
  }
  &[aria-current="true"] {
    opacity: 1;
    outline: 1px solid var(--color-black);
    outline-offset: 2px;
  }
  &:focus-visible {
    opacity: 1;
    outline: 2px solid var(--color-black);
    outline-offset: 2px;
  }
`;

export const GalleryThumbImage = styled(Image)`
  object-fit: cover;
`;

// Read by screen readers, not shown
export const VisuallyHidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;
