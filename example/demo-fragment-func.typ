
#import "slides-purryst/lib.typ": drag, div, source

#let placed-tag(..args) = [
  // use #drag in [], and not drag in {} so it can be found with string-based processing
  #drag(rbox: "-744|913|1551|366|35.7", div(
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
