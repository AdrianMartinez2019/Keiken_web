// Everything the site needs from Sanity, in one GROQ query. Published documents only
// (the public API never returns drafts).
const image = `{ alt, caption, hotspot, crop, "asset": asset->{ url, "w": metadata.dimensions.width, "h": metadata.dimensions.height } }`;

export const QUERY = `{
  "projects": *[_type == "project" && defined(slug.current)] | order(orderRank) {
    title, "slug": slug.current, "client": client->name, category, context, meta,
    challenge, made, video, results[]{ value, label },
    "cover": cover${image}, "gallery": gallery[]${image}
  },
  "clients": *[_type == "client"] | order(orderRank) {
    name, showInLogos, scale,
    "logo": logo.asset->{ url, "w": metadata.dimensions.width, "h": metadata.dimensions.height },
    "color": logoColor.asset->{ url }
  },
  "testimonials": *[_type == "testimonial"] | order(orderRank) {
    quote, name, role, "company": client->name, "project": project->slug.current
  },
  "posts": *[_type == "post" && defined(slug.current)] | order(date desc) {
    title, "slug": slug.current, category, date, excerpt, "cover": cover${image},
    "body": body[]{ ..., _type == "image" => ${image} }
  }
}`;
