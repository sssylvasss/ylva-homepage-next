import styled from "styled-components";

export const Main = styled.footer`
  width: 100vw;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background-color: white;
  margin-top: auto;
  margin-left: calc((-100vw + 100%) / 2);
  margin-right: calc((-100vw + 100%) / 2);
  padding-left: calc((100vw - 100%) / 2);
  padding-right: calc((100vw - 100%) / 2);
  box-sizing: border-box;
`;

export const BottomTextWrapper = styled.div`
  width: 100%;
  text-align: center;
  padding-top: 20px;
  border-top: 1px solid #eee;
`;

// Policy and withdrawal links for the shop
export const ShopLinks = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px 20px;
  margin: 0 0 12px;
  padding: 0;
  list-style: none;
  font-size: 13px;

  li {
    list-style: none;
  }
  a {
    color: #333;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`;

export const Text = styled.p`
  margin: 5px 0;
  font-size: 14px;
  color: #333;
`;
