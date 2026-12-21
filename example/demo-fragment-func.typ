
#import "slides-purryst/lib.typ": c, div, source

#let placed-tag(..args) = [
  // use #c in [], and not the function form in {}, so the preprocessor's
  // call-site scan finds and anchors it
  #c("drag", box: "-744|926|1551|366|35.7", div(
      div(
      ..if args.pos().len() == 0 {
        ("Some Tag",)
      } else {
        args.pos()
      },
      style: "position: absolute; left: 0; right: 0; top: -0.53em;"
    ),
    style:  "background: var(--sp-accent); color: var(--sp-bg); font-weight: bold; text-align: center; padding: 0 0em 10em; position: relative;"
  ))
]
