"use client";

import { Fragment } from "react";
import { documentToReactComponents, type Options } from "@contentful/rich-text-react-renderer";
import { INLINES, type Document } from "@contentful/rich-text-types";

const options: Options = {
  renderNode: {
    [INLINES.HYPERLINK]: (node, children) => {
      const href: string = node.data.uri;
      const external = /^https?:\/\//.test(href) && !href.includes("ylvalandofflindberg.com");
      return (
        <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {children}
        </a>
      );
    },
  },
  // Line breaks inside a paragraph
  renderText: (text) =>
    text.split("\n").map((line, i) => (
      <Fragment key={i}>
        {i > 0 && <br />}
        {line}
      </Fragment>
    )),
};

export default function RichText({ document }: { document?: Document }) {
  if (!document) return null;
  return <>{documentToReactComponents(document, options)}</>;
}
